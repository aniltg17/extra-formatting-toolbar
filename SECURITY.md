# Security

## Why Thunderbird warns about full access

Thunderbird's standard add-on APIs cannot add a toolbar row to the compose
window. This add-on uses an Experiment API instead, and Thunderbird gives every
Experiment unrestricted access. That cannot be narrowed, so the limits below
come from how the code is written. Please check them for yourself: the
privileged code is one file, `src/api/implementation.js`.

## What the code does and does not do

- It makes no network connections and includes no tracking or remote code.
- It does not read or write files, preferences, passwords or address books.
- It stores nothing.
- It reads and changes only the message open in the compose window, and reads
  the list of installed fonts to fill the font menu.
- It never evaluates code or parses HTML from strings. Elements are built with
  DOM calls, and message text is only ever inserted as text.
- It has no third-party dependencies.

## Privacy note

A font you choose is named in the email's HTML, so recipients can see that name.

## Reporting a problem

Please don't put the details of a security problem in a public issue. Use
**Security → Report a vulnerability** on this repository's GitHub page. If that
button isn't there, open an issue that only asks for a private contact.
