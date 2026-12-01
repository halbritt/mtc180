#!/usr/bin/env python3
"""Give every object in a Bambu Studio project its own process settings, as Studio's per-object settings do.

    python3 launchers/v51_cord_horn/scripts/set_object_settings.py PROJECT.3mf brim_type=outer_only brim_width=5

Studio keeps a setting made on one object as a metadata entry on that object in Metadata/model_settings.config,
where it overrides the plate's process settings for that object only. This writes such entries, replacing any of
the same name, and leaves the rest of the project as it was. Cadpole's export has no way to set them.
"""
import re
import sys
import zipfile
from xml.sax.saxutils import quoteattr

CONFIG = "Metadata/model_settings.config"
OBJECT = re.compile(r'(<object id="[^"]*">\n)(.*?)(?=\n    <part )', re.DOTALL)


def set_settings(config, settings):
    def edit(match):
        lines = [ln for ln in match.group(2).split("\n")
                 if not any(f'<metadata key="{k}" ' in ln for k in settings)]
        lines += [f"    <metadata key={quoteattr(k)} value={quoteattr(v)}/>" for k, v in settings.items()]
        return match.group(1) + "\n".join(lines)

    edited, count = OBJECT.subn(edit, config)
    if count == 0:
        raise SystemExit(f"{CONFIG} has no <object> with a <part> to set")
    return edited


def main(path, pairs):
    settings = dict(p.split("=", 1) for p in pairs)
    with zipfile.ZipFile(path) as archive:
        entries = [(info, archive.read(info)) for info in archive.infolist()]
    with zipfile.ZipFile(path, "w") as archive:
        for info, data in entries:
            if info.filename == CONFIG:
                data = set_settings(data.decode("utf-8"), settings).encode("utf-8")
            archive.writestr(info, data)
    print(f"{path}: every object set to " + ", ".join(f"{k} = {v}" for k, v in settings.items()))


if __name__ == "__main__":
    if len(sys.argv) < 3 or not all("=" in p for p in sys.argv[2:]):
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2:])
