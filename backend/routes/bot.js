const mysql = require("mysql2");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const nodemailer = require("nodemailer");

// ================= DB CONNECTION =================
const db = require("../config/dbConfig"); // mysql2 pool/connection

// ================= MAIL CONFIG =================
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "chatrapathi12052005@gmail.com",
    pass: "rsok ruxf gfuf ktbb", // Gmail App Password
  },
});

// ================= GET SCHEDULES (GROUPED BY USER) =================
async function getNextSchedulesGrouped() {
  const [rows] = await db.promise().query(`
    SELECT s.*, u.userName, u.userEmail
    FROM schedules s
    JOIN users u ON u.userId = s.userId
    WHERE s.status = 'pending'
      AND s.scheduleDate = CURDATE() + INTERVAL 1 DAY
    ORDER BY u.userId, s.startTime
  `);

  const grouped = {};

  for (const row of rows) {
    if (!grouped[row.userId]) {
      grouped[row.userId] = {
        userId: row.userId,
        userName: row.userName,
        userEmail: row.userEmail,
        schedules: [],
      };
    }
    grouped[row.userId].schedules.push(row);
  }

  return Object.values(grouped);
}

// ================= PDF GENERATION =================
function generatePDF(userData) {
  return new Promise((resolve, reject) => {
    try {
      const dir = path.join(__dirname, "pdfs");
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      const filePath = path.join(dir, `schedule_${userData.userId}.pdf`);
      const doc = new PDFDocument({ margin: 40, size: "A4" });
      const stream = fs.createWriteStream(filePath);

      doc.pipe(stream);

      // ================= TITLE =================
      doc
        .font("Helvetica-Bold")
        .fontSize(20)
        .text("Schedule Notification", { align: "center" })
        .moveDown(0.5);

      // ================= GREETING =================
      doc
        .font("Helvetica")
        .fontSize(12)
        .text(
          `Hello ${userData.userName},\n\nYour schedules for tomorrow are listed below:`
        )
        .moveDown(1);

      // ================= TABLE CONFIG =================
      const table = {
        top: doc.y,
        rowHeight: 28,
        colX: {
          date: 40,
          time: 120,
          work: 240,
          extra: 420,
        },
        colWidth: {
          date: 70,
          time: 100,
          work: 170,
          extra: 130,
        },
      };

      // ================= DRAW HEADER =================
      const drawHeader = () => {
        doc
          .rect(40, table.top, 515, table.rowHeight)
          .fill("#E8EEF3");

        doc.fillColor("#000").font("Helvetica-Bold").fontSize(11);
        doc.text("Date", table.colX.date, table.top + 8);
        doc.text("Time", table.colX.time, table.top + 8);
        doc.text("Work", table.colX.work, table.top + 8);
        doc.text("Extra Info", table.colX.extra, table.top + 8);

        doc
          .moveTo(40, table.top + table.rowHeight)
          .lineTo(555, table.top + table.rowHeight)
          .stroke();
      };

      drawHeader();

      // ================= DRAW ROWS =================
      let y = table.top + table.rowHeight;
      doc.font("Helvetica").fontSize(10);

      userData.schedules.forEach((s, index) => {
        // New page handling
        if (y + table.rowHeight > 780) {
          doc.addPage();
          table.top = 50;
          drawHeader();
          y = table.top + table.rowHeight;
        }

        // Zebra striping
        if (index % 2 === 0) {
          doc
            .rect(40, y, 515, table.rowHeight)
            .fill("#F7F9FB");
        }

        doc.fillColor("#000");
        doc.text(s.scheduleDate.toLocalString('en-in'), table.colX.date, y + 8);
        doc.text(`${s.startTime} - ${s.endTime}`, table.colX.time, y + 8);
        doc.text(s.scheduleWork, table.colX.work, y + 8, {
          width: table.colWidth.work,
        });
        doc.text(s.extraInfo || "N/A", table.colX.extra, y + 8, {
          width: table.colWidth.extra,
        });

        // Row border
        doc
          .moveTo(40, y + table.rowHeight)
          .lineTo(555, y + table.rowHeight)
          .strokeColor("#D0D0D0")
          .stroke();

        y += table.rowHeight;
      });

      // ================= FOOTER =================
      doc
        .moveDown(2)
        .fontSize(10)
        .fillColor("#333")
        .text(
          "Please be available at the scheduled times.\n\nThank you."
        );

      doc.end();

      stream.on("finish", () => {
        console.log("📄 Enhanced PDF generated:", filePath);
        resolve(filePath);
      });

      stream.on("error", reject);
    } catch (err) {
      reject(err);
    }
  });
}


// ================= SEND MAIL =================
async function sendMail(user, pdfPath) {
  await transporter.sendMail({
    from: "chatrapathi12052005@gmail.com",
    to: user.userEmail,
    subject: "Your Schedule for Tomorrow",
    text: `Hello ${user.userName},

Please find attached your schedule for tomorrow.

Thank you.`,
    attachments: [
      {
        filename: "schedule.pdf",
        path: pdfPath,
      },
    ],
  });

  console.log("📧 Mail sent to:", user.userEmail);
}

// ================= SCHEDULER =================
function runDailyAt8PM() {
  const now = new Date();
  const target = new Date();

  // 🔹 For testing (runs after 1 minute)
//   target.setMinutes(target.getMinutes() + 1);

  // 🔹 For production use instead:
  target.setHours(20, 0, 0, 0);

  if (now >= target) {
    target.setDate(target.getDate() + 1);
  }

  const delay = target - now;
  console.log("⏳ Next run at:", target.toString());

  setTimeout(async () => {
    console.log("⏰ Running schedule bot...");

    try {
      const users = await getNextSchedulesGrouped();

      for (const user of users) {
        const pdfPath = await generatePDF(user);
        await sendMail(user, pdfPath);
      }

      console.log("✅ All emails sent successfully");
    } catch (err) {
      console.error("❌ Error:", err);
    }

    runDailyAt8PM(); // schedule next run again
  }, delay);
}

// ================= START =================
runDailyAt8PM();
