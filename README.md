# Sri Vari Seva Volunteer Registration – Google Apps Script

## Files
- `Code.gs` – server-side registration, validation, unique volunteer IDs, and Google Sheets storage.
- `Index.html` – responsive TTD-inspired registration portal and ID card.
- `Styles.html` – page styling.
- `TTD_Logo.png`, `TTD_MainBanner.webp`, `TTD_Deities.webp` – original supplied image assets (also embedded in the HTML files so they render without public Drive links).

## Setup
1. Create a new Google Apps Script project at https://script.google.com/.
2. Replace the default `Code.gs` with the supplied `Code.gs`.
3. Create an HTML file named `Index` and paste `Index.html`.
4. Create an HTML file named `Styles` and paste `Styles.html`.
5. Select `setup` in the Apps Script editor and run it once. Authorize the requested Google Sheets permissions. It creates a spreadsheet and stores its ID in Script Properties. If an earlier version of this project already created the spreadsheet, setup updates the column layout while preserving matching existing data; removed emergency/photo columns are dropped.
6. Deploy > New deployment > Web app. Set **Execute as: Me** and **Who has access: Anyone**. Deploy and share the web-app URL.
7. For future code changes, use Deploy > Manage deployments > Edit > New version. Do not rerun setup unless you need to initialize/migrate the sheet.

## Registration fields
Full name, date of birth (age auto-calculated), gender, mobile, optional alternate mobile, address, city/town, PIN code, optional blood group, optional previous Sri Vari Seva experience, and declaration. No photo upload or emergency-contact fields are collected.

## Important
- Seva date is configured in `CONFIG.SEVA_DATE` in `Code.gs` as `2026-12-20`.
- Volunteer IDs are generated as `SVS26-00001`, etc.
- QR code encodes the volunteer ID only; it is not a live verification URL.
- PDF is produced through the browser print dialog; choose Save as PDF.
- This is an independent registration portal inspired by the supplied TTD website design reference. It is not integrated with or operated by the official TTD website. Confirm authorization before using official TTD marks publicly.
