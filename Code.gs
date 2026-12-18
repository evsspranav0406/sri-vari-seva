/**
 * Sri Vari Seva – Vaikunta Ekadashi 2026
 * Google Apps Script + Google Sheets + Google Drive
 *
 * IMPORTANT:
 * 1. Run setup() once from the Apps Script editor.
 * 2. Deploy as a Web app after saving all three files.
 * 3. Execute as: Me; Who has access: Anyone (as appropriate for your event).
 */

const CONFIG = {
  EVENT_TITLE: "VAIKUNTA EKADASHI 2026",
  ORGANIZATION: "SRI VARI SEVA",
  LOCATION: "TTD HIMAYATHNAGAR",
  SEVA_DATE: "2026-12-20",
  SPREADSHEET_NAME: "TTD Sri Vari Seva 2026 Registrations",
  PHOTO_FOLDER_NAME: "TTD Sri Vari Seva 2026 - Volunteer Photos",
  ID_PREFIX: "SVS26",
  MAX_PHOTO_BYTES: 2 * 1024 * 1024
};

// The two emergency-contact columns are retained for compatibility with
// an already-created spreadsheet, but the registration form does not collect them.
const HEADERS = [
  "Timestamp",
  "Volunteer ID",
  "Full Name",
  "Date of Birth",
  "Age",
  "Gender",
  "Mobile Number",
  "Alternate Mobile",
  "Address",
  "City / Town",
  "PIN Code",
  "Blood Group",
  "Emergency Contact Name",
  "Emergency Contact Mobile",
  "Seva Category",
  "Seva Date",
  "Previous Sri Vari Seva Experience",
  "Photo Drive URL",
  "Declaration Accepted"
];

function doGet() {
  const template = HtmlService.createTemplateFromFile("Index");
  template.config = publicConfig_();

  return template.evaluate()
    .setTitle("Sri Vari Seva – Volunteer Registration")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Run once from the Apps Script editor.
 * Creates/opens the registration spreadsheet and photo folder.
 */
function setup() {
  const props = PropertiesService.getScriptProperties();

  let spreadsheetId = props.getProperty("SPREADSHEET_ID");
  let ss;

  if (spreadsheetId) {
    ss = SpreadsheetApp.openById(spreadsheetId);
  } else {
    ss = SpreadsheetApp.create(CONFIG.SPREADSHEET_NAME);
    props.setProperty("SPREADSHEET_ID", ss.getId());
  }

  let sheet = ss.getSheetByName("Registrations");

  if (!sheet) {
    sheet = ss.insertSheet("Registrations");
  }

  // Initialize a new sheet, or repair headers when it is empty.
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);

    sheet.getRange(1, 1, 1, HEADERS.length)
      .setBackground("#63358C")
      .setFontColor("#ffffff")
      .setFontWeight("bold")
      .setWrap(true);

    sheet.setColumnWidths(1, HEADERS.length, 155);
    sheet.setColumnWidth(9, 260);
    sheet.setColumnWidth(16, 280);
  }

  let folderId = props.getProperty("PHOTO_FOLDER_ID");

  if (!folderId) {
    const folder = DriveApp.createFolder(CONFIG.PHOTO_FOLDER_NAME);
    folderId = folder.getId();
    props.setProperty("PHOTO_FOLDER_ID", folderId);
  } else {
    // Confirm the saved folder still exists.
    DriveApp.getFolderById(folderId);
  }

  return {
    message: "Setup complete",
    spreadsheetUrl: ss.getUrl(),
    photoFolderUrl: DriveApp.getFolderById(folderId).getUrl()
  };
}

function publicConfig_() {
  return {
    eventTitle: CONFIG.EVENT_TITLE,
    organization: CONFIG.ORGANIZATION,
    location: CONFIG.LOCATION,
    sevaDate: CONFIG.SEVA_DATE
  };
}

function submitRegistration(form) {
  validateForm_(form);

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const props = PropertiesService.getScriptProperties();
    const spreadsheetId = props.getProperty("SPREADSHEET_ID");

    if (!spreadsheetId) {
      throw new Error("Registration system is not initialized. Run setup() first.");
    }

    const ss = SpreadsheetApp.openById(spreadsheetId);
    const sheet = ss.getSheetByName("Registrations");

    if (!sheet) {
      throw new Error("Registrations sheet was not found. Run setup() again.");
    }

    const volunteerId = nextVolunteerId_(sheet);
    const dob = parseDateOfBirth_(form.dob);
    const age = calculateAge_(dob);
    const sevaDate = configuredSevaDate_();

    // Photo is optional. If provided, save it to Drive.
    let photoUrl = "";

    if (form.photoData) {
      photoUrl = savePhoto_(form.photoData, volunteerId);
    }

    const row = [
      new Date(),
      volunteerId,
      clean_(form.fullName),
      dob,
      age,
      clean_(form.gender),
      clean_(form.mobile),
      clean_(form.alternateMobile),
      clean_(form.address),
      clean_(form.city),
      clean_(form.pinCode),
      clean_(form.bloodGroup),
      "",
      "",
      "Sri Vari Seva",
      sevaDate,
      clean_(form.experience),
      photoUrl,
      "Yes"
    ];

    sheet.appendRow(row);

    const rowNumber = sheet.getLastRow();
    sheet.getRange(rowNumber, 4).setNumberFormat("dd-mmm-yyyy");
    sheet.getRange(rowNumber, 16).setNumberFormat("dd-mmm-yyyy");

    return {
      success: true,
      volunteerId: volunteerId,
      fullName: clean_(form.fullName),
      age: age,
      gender: clean_(form.gender),
      mobile: clean_(form.mobile),
      city: clean_(form.city),
      sevaDate: Utilities.formatDate(
        sevaDate,
        Session.getScriptTimeZone(),
        "dd MMM yyyy"
      ),
      photoSaved: Boolean(photoUrl)
    };

  } finally {
    lock.releaseLock();
  }
}

/**
 * Saves an optional JPG, PNG or WebP image in the Drive photo folder.
 */
function savePhoto_(dataUrl, volunteerId) {
  const match = String(dataUrl).match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
  );

  if (!match) {
    throw new Error("Photo must be a JPG, PNG or WebP image.");
  }

  const mimeType = match[1];
  const base64 = match[2];
  const bytes = Utilities.base64Decode(base64);

  if (bytes.length > CONFIG.MAX_PHOTO_BYTES) {
    throw new Error("Photo must be 2 MB or smaller.");
  }

  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty("PHOTO_FOLDER_ID");

  if (!folderId) {
    throw new Error("Photo folder is not configured. Run setup() first.");
  }

  const extension = mimeType === "image/jpeg"
    ? "jpg"
    : mimeType.split("/")[1];

  const blob = Utilities.newBlob(
    bytes,
    mimeType,
    volunteerId + "." + extension
  );

  const file = DriveApp.getFolderById(folderId).createFile(blob);
  file.setDescription("Sri Vari Seva volunteer photo: " + volunteerId);

  return file.getUrl();
}

function validateForm_(form) {
  if (!form) {
    throw new Error("No registration data received. Please refresh the page.");
  }

  const required = [
    "fullName",
    "dob",
    "gender",
    "mobile",
    "address",
    "city",
    "pinCode"
  ];

  required.forEach(function(key) {
    if (!String(form[key] || "").trim()) {
      throw new Error("Please complete the required field: " + key);
    }
  });

  const declarationAccepted =
    form.declaration === true ||
    form.declaration === "true" ||
    form.declaration === "on";

  if (!declarationAccepted) {
    throw new Error("Please accept the declaration.");
  }

  const mobile = String(form.mobile).replace(/\D/g, "");

  if (!/^[6-9]\d{9}$/.test(mobile)) {
    throw new Error("Enter a valid 10-digit Indian mobile number.");
  }

  if (!/^\d{6}$/.test(String(form.pinCode))) {
    throw new Error("Enter a valid 6-digit PIN code.");
  }

  if (form.alternateMobile) {
    const alternate = String(form.alternateMobile).replace(/\D/g, "");

    if (!/^[6-9]\d{9}$/.test(alternate)) {
      throw new Error("Enter a valid alternate mobile number.");
    }
  }

  // Validate optional photo before writing any registration data.
  if (form.photoData) {
    const photoMatch = String(form.photoData).match(
      /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/
    );

    if (!photoMatch) {
      throw new Error("Photo must be a JPG, PNG or WebP image.");
    }
  }

  parseDateOfBirth_(form.dob);
  configuredSevaDate_();
}

function parseDateOfBirth_(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    throw new Error("Enter a valid date of birth.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error("Enter a valid date of birth.");
  }

  return date;
}

function configuredSevaDate_() {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(CONFIG.SEVA_DATE)) {
    throw new Error("Invalid seva date configuration.");
  }

  const parts = CONFIG.SEVA_DATE.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);

  if (
    isNaN(date.getTime()) ||
    date.getFullYear() !== parts[0] ||
    date.getMonth() !== parts[1] - 1 ||
    date.getDate() !== parts[2]
  ) {
    throw new Error("Invalid configured seva date.");
  }

  return date;
}

function calculateAge_(dob) {
  if (!(dob instanceof Date) || isNaN(dob.getTime())) {
    throw new Error("Enter a valid date of birth.");
  }

  const today = new Date();

  if (dob > today) {
    throw new Error("Date of birth cannot be in the future.");
  }

  let age = today.getFullYear() - dob.getFullYear();

  if (
    today.getMonth() < dob.getMonth() ||
    (
      today.getMonth() === dob.getMonth() &&
      today.getDate() < dob.getDate()
    )
  ) {
    age--;
  }

  if (age < 0) {
    throw new Error("Date of birth cannot be in the future.");
  }

  return age;
}

function nextVolunteerId_(sheet) {
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return CONFIG.ID_PREFIX + "-00001";
  }

  const ids = sheet
    .getRange(2, 2, lastRow - 1, 1)
    .getDisplayValues()
    .flat();

  let maxSerial = 0;
  const escapedPrefix = CONFIG.ID_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const idPattern = new RegExp("^" + escapedPrefix + "-(\\d+)$");

  ids.forEach(function(id) {
    const match = String(id).trim().match(idPattern);

    if (match) {
      maxSerial = Math.max(maxSerial, Number(match[1]));
    }
  });

  return CONFIG.ID_PREFIX + "-" +
    String(maxSerial + 1).padStart(5, "0");
}

function clean_(value) {
  return String(value == null ? "" : value)
    .trim()
    .replace(/[<>]/g, "");
}
