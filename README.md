# Following, sorted

A browser-local Instagram list review app for main and secondary accounts. Deployed privately with ChatGPT Sites. No passwords, cookies, exported lists, or personal review data are committed to this repository.

## Data access

The website cannot read an Instagram session across origins. Meta's supported professional-account APIs do not provide this personal follow-list migration workflow.

The optional desktop Chrome/Edge companion reads profile links displayed in an Instagram followers/following dialog. It uses normal page scrolling, stops on restriction messages, and requires the user to verify the count and confirm list completeness before sending it to the app. No private endpoints, session-cookie extraction, or follow/unfollow automation are used.

**Status:** parser, bridge protocol, exports and app interactions can be tested independently. Real Instagram capture is not verified until tested while the user is signed into Instagram. Instagram UI changes, virtualised lists, recommendations and account restrictions can make captures incomplete. Follow-back results must not be treated as current authoritative data.

Install: unzip `dist/following-sorted-companion.zip`, open Chrome/Edge Extensions, enable Developer mode, Load unpacked, then choose that folder. Reload the app. It requires desktop Chrome/Edge, not iPhone Chrome. If hosting under another origin, adjust `host_permissions`, bridge matches and APP in the companion, and rebuild its ZIP.

Instagram JSON/ZIP import remains available as a fallback. Select all followers parts or the original ZIP.

## View and export

- Main following review, full main followers, and Finsta following views.
- Follow-back, classification, visibility, topic and decision filters.
- Real `.xlsx` workbook with separate lists and snapshot metadata.
- `.docx` file that can be opened in Google Docs, plus clipboard copy.
- Exports are generated locally. They are not automatically uploaded into Google Drive.
- Local browser storage with downloadable JSON backups. No cross-device sync.

## Development

No runtime dependencies. `npm test` runs import, filter, migration, capture-parser and Office-file tests. Serve `dist/` using a static file server.

## Hosting and GitHub Pages

The existing app remains private on ChatGPT Sites. Source is versioned in its hosted Git repository.

An optional GitHub Pages workflow is provided and runs manually. GitHub Pages hosts only static frontend files and does not provide an Instagram backend or this deployment's ChatGPT access gate. Pages sites are generally public even when the source repository is private. Check account plan and audience before enabling. No user account lists or backups should ever be committed.

For a separate private GitHub repository, push this source there. Enable Pages with GitHub Actions only if that hosting and audience are intended, then run the manual workflow. GitHub login/permissions are required; a repo or deployment is not created merely by having this workflow file.
