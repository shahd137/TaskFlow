const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const uploadDirectory = path.join(__dirname, "../../uploads");

if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, { recursive: true });
}
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${crypto.randomUUID()}${path
      .extname(file.originalname)
      .toLowerCase()}`;

    cb(null, uniqueName);
  },
});
const allowedTypes = {
  ".pdf": ["application/pdf"],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".doc": ["application/msword"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
};
const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();
  const allowedMimeTypes = allowedTypes[extension];
  if (!allowedMimeTypes || !allowedMimeTypes.includes(file.mimetype)) {
    return cb(
      new Error(
        "Invalid file type. Allowed: PDF, PNG, JPG, JPEG, DOC, DOCX."
      )
    );
  }
  cb(null, true);
};
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
});
const handleSingleUpload = (fieldName) => {
  const middleware = upload.single(fieldName);
  return (req, res, next) => {
    middleware(req, res, (error) => {
      if (!error) {
        return next();
      }
      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({
            success: false,
            message: "File is too large. Maximum allowed size is 5 MB.",
          });
        }
        return res.status(400).json({
          success: false,
          message: "Invalid upload. Please upload only one valid file.",
        });
      }
      return res.status(400).json({
        success: false,
        message: error.message || "Invalid file upload.",
      });
    });
  };
};
module.exports = {
  single: handleSingleUpload,
};
