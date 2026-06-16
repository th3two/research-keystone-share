#!/usr/bin/env python3
"""
Assemble a system-design presentation from a template, fragment files,
and .gen-meta.json (metadata only).

Usage:
    python3 assemble-sysdesign.py <domain_dir> <template_path>

Fragment files (.gen-*.html) contain HTML sections delimited by
<!-- FRAGMENT: key_name --> markers. The script parses these, builds a
cross-reference index, loads parent-ref-data.json, merges everything
with static metadata from .gen-meta.json, and replaces all template
placeholders. Writes index.html and cleans up intermediate files.
"""

import json
import os
import re
import sys
import glob


def read_file(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def write_file(path, content):
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)


def load_meta(meta_path):
    with open(meta_path, "r", encoding="utf-8") as f:
        return json.load(f)


def parse_fragments(presentation_dir):
    """Parse all .gen-*.html fragment files and extract keyed content.

    Fragment files use <!-- FRAGMENT: key_name --> markers to delimit
    sections. Returns (fragments_dict, combined_html).
    """
    fragment_files = sorted(glob.glob(os.path.join(presentation_dir, ".gen-*.html")))
    if not fragment_files:
        return {}, ""

    fragments = {}
    combined_parts = []

    for fpath in fragment_files:
        content = read_file(fpath)
        combined_parts.append(content)

        # Split by FRAGMENT markers
        parts = re.split(r'<!--\s*FRAGMENT:\s*(\S+)\s*-->', content)
        # parts[0] is content before first marker (usually empty/whitespace)
        # parts[1] is key1, parts[2] is content1, parts[3] is key2, etc.
        for i in range(1, len(parts), 2):
            key = parts[i].strip()
            value = parts[i + 1].strip() if i + 1 < len(parts) else ""
            fragments[key] = value

    combined_html = "\n".join(combined_parts)
    return fragments, combined_html


def build_xref_index(combined_html):
    """Build cross-reference index from HTML id attributes.

    Scans for id="..." matching known prefixes and maps UPPER-ID to #lower-id.
    Also adds standard section anchors.
    """
    xref = {}

    # Known ID prefixes to index
    prefixes = ("cap-", "fc-", "j-", "d-atsd-", "q-atsd-", "cs-atsd-", "sc-")

    # Find all id attributes
    for match in re.finditer(r'id="([^"]+)"', combined_html):
        id_val = match.group(1)
        if any(id_val.startswith(p) for p in prefixes):
            upper_id = id_val.upper()
            xref[upper_id] = f"#{id_val}"

    # Standard section anchors
    section_anchors = [
        "overview", "journeys", "capabilities", "scope",
        "architecture", "stack", "crosscutting", "specification",
    ]
    for anchor in section_anchors:
        xref[anchor.upper()] = f"#{anchor}"

    return xref


def load_parent_ref(presentation_dir):
    """Load parent-ref-data.json if it exists, else return empty dict."""
    path = os.path.join(presentation_dir, "parent-ref-data.json")
    if os.path.isfile(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def replace_placeholders(template, meta):
    """Replace all {{key}} and <!-- {{key}} --> patterns with values from meta."""
    result = template

    # Alias map: template placeholder name → meta.json key name
    # Handles cases where the template uses a different name than the meta key
    aliases = {
        "PREFIX": "prefix",
        "YYYY-MM-DD": "date",
    }
    for template_key, meta_key in aliases.items():
        if meta_key in meta:
            placeholder = "{{" + template_key + "}}"
            result = result.replace(placeholder, str(meta[meta_key]))

    # Comment-wrapped placeholders first: <!-- {{key}} -->
    comment_keys = ["overview_nav_items", "solution_summary", "system_context_diagram"]
    for key in comment_keys:
        pattern = f"<!-- {{{{{key}}}}} -->"
        if key in meta:
            result = result.replace(pattern, str(meta[key]))

    # JSON block placeholders — serialise dicts
    json_keys = ["parent_ref_json", "xref_index_json"]
    for key in json_keys:
        placeholder = "{{" + key + "}}"
        if key in meta and placeholder in result:
            value = meta[key]
            if isinstance(value, dict) or isinstance(value, list):
                result = result.replace(placeholder, json.dumps(value))
            else:
                result = result.replace(placeholder, str(value))

    # All remaining {{key}} placeholders
    for key, value in meta.items():
        if key in json_keys:
            continue  # already handled
        placeholder = "{{" + key + "}}"
        if placeholder in result:
            result = result.replace(placeholder, str(value))

    return result


def find_remaining_placeholders(content):
    """Return list of any remaining {{...}} placeholders."""
    return re.findall(r"\{\{[^}]+\}\}", content)


def cleanup_gen_files(presentation_dir):
    """Delete all .gen-*.html and .gen-meta.json files."""
    patterns = [
        os.path.join(presentation_dir, ".gen-*.html"),
        os.path.join(presentation_dir, ".gen-meta.json"),
    ]
    removed = []
    for pat in patterns:
        for path in glob.glob(pat):
            os.remove(path)
            removed.append(os.path.basename(path))
    return removed


def main():
    if len(sys.argv) != 3:
        print("Usage: python3 assemble-sysdesign.py <domain_dir> <template_path>")
        sys.exit(1)

    domain_dir = sys.argv[1]
    template_path = sys.argv[2]
    presentation_dir = os.path.join(domain_dir, "presentation")
    meta_path = os.path.join(presentation_dir, ".gen-meta.json")
    output_path = os.path.join(presentation_dir, "index.html")

    # Validate inputs
    if not os.path.isdir(domain_dir):
        print(f"Error: domain directory not found: {domain_dir}")
        sys.exit(1)

    if not os.path.isfile(template_path):
        print(f"Error: template not found: {template_path}")
        sys.exit(1)

    if not os.path.isfile(meta_path):
        print(f"Error: .gen-meta.json not found: {meta_path}")
        sys.exit(1)

    # Read inputs
    template = read_file(template_path)
    meta = load_meta(meta_path)

    # Parse fragment files and merge into meta
    fragments, combined_html = parse_fragments(presentation_dir)
    if fragments:
        print(f"Parsed {len(fragments)} fragment(s) from .gen-*.html files")
        meta.update(fragments)

    # Build cross-reference index from combined HTML
    if combined_html:
        xref = build_xref_index(combined_html)
        meta["xref_index_json"] = xref
        print(f"Built xref index: {len(xref)} entries")

    # Load parent reference data
    parent_ref = load_parent_ref(presentation_dir)
    if parent_ref:
        meta["parent_ref_json"] = parent_ref
        print(f"Loaded parent-ref-data.json: {len(parent_ref)} entries")

    # Assemble
    output = replace_placeholders(template, meta)

    # Write output
    write_file(output_path, output)

    # Clean up intermediate files
    removed = cleanup_gen_files(presentation_dir)

    # Report
    line_count = output.count("\n") + 1
    print(f"Assembled: {output_path}")
    print(f"Lines: {line_count}")

    if removed:
        print(f"Cleaned up: {', '.join(removed)}")

    remaining = find_remaining_placeholders(output)
    if remaining:
        unique = sorted(set(remaining))
        print(f"WARNING: {len(unique)} unreplaced placeholder(s) remain:")
        for p in unique:
            print(f"  {p}")
    else:
        print("All placeholders replaced.")


if __name__ == "__main__":
    main()
