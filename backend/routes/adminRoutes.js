const express = require('express');
const router = express.Router();
const db = require('../config/dbConfig');
const auth = require('../middleware/auth');
const path = require('path');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;

/* =========================================================
   ADMIN PAGES (HTML)
========================================================= */

// Admin Dashboard
router.get('/dashboard', auth.isAuthenticated, auth.isAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, '../../frontend/admin/adminDashboard.html'));
});

// Admin Edit Company Page
router.get('/AdminEditCompany', auth.isAuthenticated, auth.isAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, '../../frontend/admin/adminEditCompany.html'));
});

/* =========================================================
   COMPANY MANAGEMENT APIs
========================================================= */

/* 1. GET ALL COMPANIES */
router.get('/AllCompanies', auth.isAuthenticated, auth.isAdmin, async (req, res) => {
    try {
        const [rows] = await db.promise().query(`
            SELECT 
                companyId, companyName, companyPhone, companyEmail,
                status, subscriptionStartDate, subscriptionEndDate, createdAt
            FROM companies
            ORDER BY createdAt DESC
        `);
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to fetch companies' });
    }
});

/* 2. GET SINGLE COMPANY DATA */
router.get('/CompanyDataForAdmin', auth.isAuthenticated, auth.isAdmin, async (req, res) => {
    const { companyId } = req.query;
    try {
        const [rows] = await db.promise().query(
            'SELECT * FROM companies WHERE companyId = ? LIMIT 1',
            [companyId]
        );
        if (!rows.length) return res.status(404).json({ message: 'Company not found' });
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching company' });
    }
});

/* 3. ADD NEW COMPANY */
router.post('/AdminAddCompany', auth.isAuthenticated, auth.isAdmin, async (req, res) => {
    const { companyName, companyEmail, subscriptionStartDate, subscriptionEndDate } = req.body;

    if (!companyName || !companyEmail) {
        return res.status(400).json({ message: 'Missing required fields' });
    }
const password = '12345678';
    const companyId = `${companyName.slice(0,3).toUpperCase()}${Date.now().toString().slice(-4)}`;

    try {
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        await db.promise().query(
            `INSERT INTO companies 
             (companyId, companyName, companyEmail, password, subscriptionStartDate, subscriptionEndDate, status)
             VALUES (?, ?, ?, ?, ?, ?, 'active')`,
            [companyId, companyName, companyEmail, hashedPassword, subscriptionStartDate, subscriptionEndDate]
        );

        res.json({ message: 'Company added successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Database error or duplicate company' });
    }
});

/* 4. UPDATE COMPANY */
router.put('/AdminUpdateCompany', auth.isAuthenticated, auth.isAdmin, async (req, res) => {
    const { companyId } = req.query;
    const {
        companyName, companyEmail, companyPhone,
        status, subscriptionStartDate, subscriptionEndDate
    } = req.body;

    try {
        await db.promise().query(
            `UPDATE companies SET 
                companyName=?, companyEmail=?, companyPhone=?,
                status=?, subscriptionStartDate=?, subscriptionEndDate=?
             WHERE companyId=?`,
            [companyName, companyEmail, companyPhone, status, subscriptionStartDate, subscriptionEndDate, companyId]
        );
        res.json({ message: 'Company updated' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Update failed' });
    }
});

/* 5. DELETE COMPANY */
router.delete('/AdminDeleteCompany', auth.isAuthenticated, auth.isAdmin, async (req, res) => {
    const { companyId } = req.query;
    try {
        await db.promise().query('DELETE FROM companies WHERE companyId=?', [companyId]);
        res.json({ message: 'Company deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Deletion failed' });
    }
});

/* =========================================================
   USER MANAGEMENT (MD & EMPLOYEES)
========================================================= */

/* 6. GET ALL USERS FOR A SPECIFIC COMPANY */
router.get('/CompanyUsers', auth.isAuthenticated, auth.isAdmin, async (req, res) => {
    const { companyId } = req.query;
    try {
        const [rows] = await db.promise().query(
            `SELECT userId, userName, userEmail, userRole, createdAt
             FROM users WHERE companyId = ?`,
            [companyId]
        );
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to fetch users' });
    }
});

/* 7. ADMIN CREATE USER */
router.post('/AdminCreateUser', auth.isAuthenticated, auth.isAdmin, async (req, res) => {
    const { userId, userName, userEmail, password, userRole, companyId } = req.body;

    try {
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        await db.promise().query(
            `INSERT INTO users (userId, userName, userEmail, password, userRole, companyId)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [userId, userName, userEmail, hashedPassword, userRole, companyId]
        );

        res.json({ message: 'User created successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to create user' });
    }
});

/* =========================================================
   LOGOUT
========================================================= */

router.post('/Logout', (req, res) => {
    req.session.destroy(err => {
        if (err) return res.status(500).json({ message: 'Logout failed' });
        res.clearCookie('connect.sid');
        res.json({ message: 'Logged out successfully' });
    });
});

module.exports = router;
