const express = require("express");
const router = express.Router();
const path = require("path");
const db = require("../config/dbConfig");
const auth = require("../middleware/auth");

// ==========================================
// 1. PAGE NAVIGATION ROUTES
// ==========================================
router.get("/dashboard", auth.isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, "../../frontend/staff/dashboard.html"));
});

router.get("/visitorsHistory", auth.isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, "../../frontend/staff/visitorsHistory.html"));
});

router.get("/schedulesHistory", auth.isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, "../../frontend/staff/schedulesHistory.html"));
});

router.get("/visitorRejectPage", (req, res) => {
    res.sendFile(path.join(__dirname, "../../frontend/staff/visitorRejectPage.html"));
});

// ==========================================
// 2. APPOINTMENT ROUTES (Schedules Table)
// ==========================================

// Get all schedules for logged-in staff
router.get("/mySchedules", auth.isAuthenticated, async (req, res) => {
    const { userId, companyId } = req.session.user;
    try {
        const [rows] = await db.promise().query(
            "SELECT * FROM schedules WHERE userId=? AND companyId=? ORDER BY scheduleDate DESC, startTime DESC",
            [userId, companyId]
        );
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Add new schedule
router.post("/addSchedule", auth.isAuthenticated, async (req, res) => {
    const { userId, companyId } = req.session.user;
    const { scheduleWork, scheduleDate, startTime, endTime, extraInfo, status } = req.body;
    try {
        await db.promise().query(
            `INSERT INTO schedules (userId, companyId, scheduleDate, startTime, endTime, scheduleWork, extraInfo, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, companyId, scheduleDate, startTime, endTime, scheduleWork, extraInfo || null, status || 'pending']
        );
        res.json({ message: "Schedule created successfully" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Update schedule (PUT)
router.put("/updateSchedule/:id", auth.isAuthenticated, async (req, res) => {
    const { userId } = req.session.user;
    const { scheduleWork, scheduleDate, startTime, endTime, extraInfo, status } = req.body;
    try {
        const [result] = await db.promise().query(
            `UPDATE schedules SET scheduleWork=?, scheduleDate=?, startTime=?, endTime=?, extraInfo=?, status=?
             WHERE scheduleId=? AND userId=?`,
            [scheduleWork, scheduleDate, startTime, endTime, extraInfo, status, req.params.id, userId]
        );
        res.json({ message: "Schedule updated" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Delete schedule
router.delete("/deleteSchedule/:id", auth.isAuthenticated, async (req, res) => {
    const { userId } = req.session.user;
    try {
        await db.promise().query("DELETE FROM schedules WHERE scheduleId=? AND userId=?", [req.params.id, userId]);
        res.json({ message: "Deleted" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// 3. VISITOR ROUTES (OfficeEntries Table)
// ==========================================

// Get all visitor history for logged-in staff
router.get("/myVisitorsFullHistory", auth.isAuthenticated, async (req, res) => {
    const { userId, companyId } = req.session.user;
    try {
        const [rows] = await db.promise().query(
            `SELECT entryId, visitorName, visitorPhone, visitDate, visitTime, reason, status, comments 
             FROM officeEntries 
             WHERE userId=? AND companyId=? 
             ORDER BY visitDate DESC, visitTime DESC`,
            [userId, companyId]
        );
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get("/myVisitors", auth.isAuthenticated, async (req, res) => {
    const { userId, companyId } = req.session.user;
    try {
        const [rows] = await db.promise().query(
            `SELECT entryId,visitorType, visitorName, visitorPhone, visitDate, visitTime, reason, status, comments 
             FROM officeEntries 
             WHERE userId=? AND companyId=? And visitDate=curDate()
             ORDER BY visitDate DESC, visitTime DESC`,
            [userId, companyId]
        );
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Add new visitor entry
router.post("/addVisitor", auth.isAuthenticated, async (req, res) => {
    const { userId, companyId } = req.session.user;
    const { visitorType,visitorName, visitorPhone, visitDate, visitTime, reason, status, comments } = req.body;
    try {
        await db.promise().query(
            `INSERT INTO officeEntries (visitorType,visitorName, visitorPhone, visitDate, visitTime, reason, status, comments, userId, companyId)
             VALUES (?,?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [visitorType,visitorName, visitorPhone, visitDate, visitTime, reason, status || 'pending', comments, userId, companyId]
        );
        res.json({ message: "Visitor logged successfully" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Update visitor entry (PUT)
router.put("/updateVisitor/:id", auth.isAuthenticated, async (req, res) => {
    const { userId } = req.session.user;
    const {visitorType, visitorName, visitorPhone, visitDate, visitTime, reason, status, comments } = req.body;
    try {
        await db.promise().query(
            `UPDATE officeEntries 
             SET visitorType=?,visitorName=?, visitorPhone=?, visitDate=?, visitTime=?, reason=?, status=?, comments=?
             WHERE entryId=? AND userId=?`,
            [visitorType,visitorName, visitorPhone, visitDate, visitTime, reason, status, comments, req.params.id, userId]
        );
        res.json({ message: "Visitor entry updated" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});



router.get("/visitor/action/:entryId/:status", async (req, res) => {
    const { entryId, status } = req.params;
let rejectReason='NA'
    if (!["approved", "rejected"].includes(status)) {
        return res.status(400).send("Invalid action");
    }
    if(status=='rejected'){
        rejectReason=req.query.rejectReason
    }

    try {
        await db.promise().query(
            `UPDATE officeEntries SET status = ? , rejectReason=? WHERE entryId = ?`,
            [status,rejectReason, entryId]
        );

        // res.send(`
        //     <h2>Visitor ${status.toUpperCase()} Successfully</h2>
        //     <p>You may close this window.</p>
        // `);


        res.sendFile(path.join(__dirname, `../../frontend/entry${status}.html`));
    } catch (err) {
        res.status(500).send("Something went wrong");
    }
});


// Note: No Delete route for visitors as per your requirement.

module.exports = router;