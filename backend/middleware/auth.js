/**
 * officeFrontDesk - Auth Middleware (HYBRID)
 * -----------------------------------------
 * Supports:
 * - Page routes  → alert + redirect
 * - API routes   → JSON / script redirect
 *
 * Roles:
 * admin | receptionist | user
 */

const ROLES = {
    ADMIN: "admin",
    RECEPTIONIST: "receptionist",
    USER: "user"
};

/* =====================================================
   HELPER: Detect API (fetch / ajax) request
===================================================== */
const isApiRequest = (req) => {
    return (
        req.xhr ||
        req.headers.accept?.includes("application/json") ||
        req.headers["content-type"]?.includes("application/json")
    );
};

/* =====================================================
   HELPER: Not Authenticated
===================================================== */
const handleNotAuthenticated = (req, res) => {
    if (isApiRequest(req)) {
        return res.status(401).send(`
            <script>
                alert("Please login to continue");
                window.location.href = "/";
            </script>
        `);
    }

    return res.send(`
        <script>
            alert("Please login to continue");
            window.location.href = "/";
        </script>
    `);
};

/* =====================================================
   HELPER: Forbidden (Wrong Role)
===================================================== */
const handleForbidden = (req, res, message) => {
    if (isApiRequest(req)) {
        return res.status(403).send(`
            <script>
                alert("${message}");
                window.location.href = "/";
            </script>
        `);
    }

    return res.send(`
        <script>
            alert("${message}");
            window.location.href = "/";
        </script>
    `);
};

/* =====================================================
   AUTH CHECK
===================================================== */
const isAuthenticated = (req, res, next) => {
    if (!req.session || !req.session.user) {
        return handleNotAuthenticated(req, res);
    }
    next();
};

/* =====================================================
   ROLE CHECKERS
===================================================== */

const isAdmin = (req, res, next) => {
    if (!req.session?.user) return handleNotAuthenticated(req, res);
    if (req.session.user.role !== ROLES.ADMIN)
        return handleForbidden(req, res, "Admin access only");
    next();
};

const isReceptionist = (req, res, next) => {
    if (!req.session?.user) return handleNotAuthenticated(req, res);
    if (req.session.user.role !== ROLES.RECEPTIONIST)
        return handleForbidden(req, res, "Receptionist access only");
    next();
};

const isUser = (req, res, next) => {
    if (!req.session?.user) return handleNotAuthenticated(req, res);
    if (req.session.user.role !== ROLES.USER)
        return handleForbidden(req, res, "User access only");
    next();
};

/* =====================================================
   EXPORTS
===================================================== */
module.exports = {
    ROLES,
    isAuthenticated,
    isAdmin,
    isReceptionist,
    isUser
};
