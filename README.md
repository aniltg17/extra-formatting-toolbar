# Extra Formatting Toolbar

A Thunderbird add-on that puts a second formatting toolbar in the compose window.

- Fonts (common ones first, then everything installed), exact sizes, text color, highlight
- Strikethrough, superscript, subscript, change case
- Alignment, line spacing
- Tables, horizontal lines, inline code, code blocks
- Copy formatting, clear formatting

Requires Thunderbird 128 or later. Tested on Thunderbird 140 ESR.

## Install

Add-ons and Themes → gear icon → Install Add-on From File → choose the `.xpi`.

## Build

```
python3 build.py
```

This needs only Python 3 and writes `extra-formatting-toolbar.xpi`. It also
prints the SHA-256 hash, which you can compare with a published release.

## Layout

| Path | Purpose |
| --- | --- |
| `src/manifest.json` | Add-on details |
| `src/background.js` | Starts the toolbar |
| `src/api/schema.json` | Declares the Experiment API (one function, `start`) |
| `src/api/implementation.js` | The toolbar itself |

## Security

See [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
