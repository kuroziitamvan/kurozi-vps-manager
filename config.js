require("dotenv").config();
module.exports = {
  BOT_TOKEN: process.env.BOT_TOKEN || "",
  OWNER_ID: Number(process.env.OWNER_ID || 0),
  SSH_TIMEOUT: Number(process.env.SSH_TIMEOUT || 15000),
  MAX_LOG_LINES: 30
};