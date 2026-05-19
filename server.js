const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

mongoose.connect("mongodb://127.0.0.1:27017/voting_system")
.then(() => console.log("MongoDB Connected ✅"))
.catch(err => console.log(err));

// ================= SCHEMAS =================

// USERS
const userSchema = new mongoose.Schema({
    id: String,
    password: String,
    name: String,
    hasVoted: [String]
});
const User = mongoose.model("User", userSchema);

// ADMINS
const adminSchema = new mongoose.Schema({
    id: String,
    password: String,
    name: String
});
const Admin = mongoose.model("Admin", adminSchema);

// SESSIONS
const sessionSchema = new mongoose.Schema({
    title: String,
    status: String,
    candidates: [{ name: String, votes: Number }]
});
const Session = mongoose.model("Session", sessionSchema);

// VOTES
const voteSchema = new mongoose.Schema({
    sessionId: String,
    candidateIndex: Number,
    userId: String
});
const Vote = mongoose.model("Vote", voteSchema);

// ================= ROUTES =================

// TEST
app.get("/", (req, res) => {
    res.send("Backend Server Running ✅");
});

// ================= USER MANAGEMENT =================

// CREATE USER
app.post("/create-user", async (req, res) => {
    const { id, password, name } = req.body;

    const existing = await User.findOne({ id });
    if (existing) {
        return res.json({ msg: "User already exists ❌" });
    }

    await User.create({
        id,
        password,
        name,
        hasVoted: []
    });

    res.json({ msg: "User Created ✅" });
});

// GET ALL USERS
app.get("/get-users", async (req, res) => {
    const users = await User.find();
    res.json(users);
});

// DELETE USER
app.post("/delete-user", async (req, res) => {
    const { id } = req.body;

    await User.deleteOne({ id });

    res.json({ msg: "User Deleted ✅" });
});

// RESET PASSWORD
app.post("/reset-password", async (req, res) => {
    const { userId } = req.body;

    await User.updateOne(
        { id: userId },
        { $set: { password: "123" } }
    );

    res.json({ msg: "Password Reset ✅" });
});

// ================= ADMIN =================

// CREATE ADMIN
app.post("/create-admin", async (req, res) => {
    const { id, password, name } = req.body;

    await Admin.create({ id, password, name });

    res.json({ msg: "Admin Created ✅" });
});

// ================= LOGIN =================

app.post("/login", async (req, res) => {
    const { id, password, role } = req.body;

    if (role === "admin") {
        const admin = await Admin.findOne({ id, password });
        if (!admin) return res.json({ status: false });
        return res.json({ status: true, user: admin });
    } else {
        const user = await User.findOne({ id, password });
        if (!user) return res.json({ status: false });
        return res.json({ status: true, user: user });
    }
});

// ================= SESSIONS =================

// GET SESSIONS
app.get("/sessions", async (req, res) => {
    const sessions = await Session.find();
    res.json(sessions);
});

// CREATE SESSION
app.post("/create-session", async (req, res) => {
    const { title, candidates } = req.body;

    await Session.create({
        title,
        status: "active",
        candidates
    });

    res.json({ msg: "Session Created ✅" });
});

// CLOSE SESSION
app.post("/close-session", async (req, res) => {

    const { sessionId } = req.body;

    await Session.findByIdAndDelete(sessionId);

    // delete related votes also
    await Vote.deleteMany({ sessionId });

    res.json({ msg: "Session Deleted ✅" });

});
// ================= VOTING =================

// CAST VOTE (Backend vote logic - separate from blockchain)
app.post("/vote", async (req, res) => {
    const { userId, sessionId, candidateIndex } = req.body;

    try {

        const already = await Vote.findOne({ userId, sessionId });
        if (already)
            return res.json({ status: false, msg: "Already voted ❌" });

        const session = await Session.findById(sessionId);
        if (!session)
            return res.json({ status: false, msg: "Session not found" });

        if (session.status === "closed")
            return res.json({ status: false, msg: "Election closed" });

        session.candidates[candidateIndex].votes += 1;
        await session.save();

        await Vote.create({ userId, sessionId, candidateIndex });

        const user = await User.findOne({ id: userId });
        user.hasVoted.push(sessionId);
        await user.save();

        res.json({ status: true, msg: "Vote Counted ✅" });

    } catch {
        res.json({ status: false, msg: "Server error" });
    }
});

// ================= SERVER =================

app.listen(5000, () => {
    console.log("Server running on port 5000 🚀");
});