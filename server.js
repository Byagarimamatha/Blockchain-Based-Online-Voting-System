const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/voting_system";

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

let dbReady = false;

// In-memory fallback store used only when MongoDB is unavailable (e.g. local preview without mongod)
const memStore = {
    admins: [{ id: "admin", password: "admin", name: "Chief Election Officer" }],
    users: [
        { id: "user1", password: "123", name: "Raju", hasVoted: [] },
        { id: "user2", password: "123", name: "Farhan", hasVoted: [] },
        { id: "user3", password: "123", name: "Rancho", hasVoted: [] }
    ],
    sessions: [
        {
            _id: "session_01",
            title: "General Championship 2026",
            status: "active",
            candidates: [
                { name: "Iron Man", votes: 0 },
                { name: "Captain America", votes: 0 },
                { name: "Thor", votes: 0 },
                { name: "Hulk", votes: 0 },
                { name: "Black Widow", votes: 0 }
            ]
        }
    ],
    votes: []
};

// ================= SCHEMAS =================

const userSchema = new mongoose.Schema({
    id: String,
    password: String,
    name: String,
    hasVoted: [String]
});
const User = mongoose.model("User", userSchema);

const adminSchema = new mongoose.Schema({
    id: String,
    password: String,
    name: String
});
const Admin = mongoose.model("Admin", adminSchema);

const sessionSchema = new mongoose.Schema({
    title: String,
    status: String,
    candidates: [{ name: String, votes: Number }]
});
const Session = mongoose.model("Session", sessionSchema);

const voteSchema = new mongoose.Schema({
    sessionId: String,
    candidateIndex: Number,
    userId: String
});
const Vote = mongoose.model("Vote", voteSchema);

async function seedDefaults() {
    try {
        if (await Admin.countDocuments() === 0) {
            await Admin.create({ id: "admin", password: "admin", name: "Chief Election Officer" });
        }
        if (await User.countDocuments() === 0) {
            await User.insertMany([
                { id: "user1", password: "123", name: "Raju", hasVoted: [] },
                { id: "user2", password: "123", name: "Farhan", hasVoted: [] },
                { id: "user3", password: "123", name: "Rancho", hasVoted: [] }
            ]);
        }
        if (await Session.countDocuments() === 0) {
            await Session.create({
                title: "General Championship 2026",
                status: "active",
                candidates: [
                    { name: "Iron Man", votes: 0 },
                    { name: "Captain America", votes: 0 },
                    { name: "Thor", votes: 0 },
                    { name: "Hulk", votes: 0 },
                    { name: "Black Widow", votes: 0 }
                ]
            });
        }
    } catch (err) {
        console.error("Seed error:", err.message);
    }
}

mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 })
.then(async () => {
    console.log("MongoDB Connected ✅");
    await seedDefaults();
    dbReady = true;
})
.catch(err => {
    console.warn("MongoDB unavailable, using in-memory fallback store:", err.message);
    dbReady = false;
});

// ================= ROUTES =================

app.get("/health", (req, res) => {
    res.json({ ok: true, dbConnected: dbReady, mode: dbReady ? "mongodb" : "in-memory" });
});

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// ================= USER MANAGEMENT =================

app.post("/create-user", async (req, res) => {
    const { id, password, name } = req.body;
    if (!dbReady) {
        if (memStore.users.find(u => u.id === id)) {
            return res.json({ msg: "User already exists ❌" });
        }
        memStore.users.push({ id, password, name, hasVoted: [] });
        return res.json({ msg: "User Created ✅" });
    }

    const existing = await User.findOne({ id });
    if (existing) {
        return res.json({ msg: "User already exists ❌" });
    }

    await User.create({ id, password, name, hasVoted: [] });
    res.json({ msg: "User Created ✅" });
});

app.get("/get-users", async (req, res) => {
    if (!dbReady) return res.json(memStore.users);
    const users = await User.find();
    res.json(users);
});

app.post("/delete-user", async (req, res) => {
    const { id } = req.body;
    if (!dbReady) {
        memStore.users = memStore.users.filter(u => u.id !== id);
        return res.json({ msg: "User Deleted ✅" });
    }
    await User.deleteOne({ id });
    res.json({ msg: "User Deleted ✅" });
});

app.post("/reset-password", async (req, res) => {
    const { userId } = req.body;
    if (!dbReady) {
        const user = memStore.users.find(u => u.id === userId);
        if (user) user.password = "123";
        return res.json({ msg: "Password Reset ✅" });
    }
    await User.updateOne({ id: userId }, { $set: { password: "123" } });
    res.json({ msg: "Password Reset ✅" });
});

// ================= ADMIN =================

app.post("/create-admin", async (req, res) => {
    const { id, password, name } = req.body;
    if (!dbReady) {
        memStore.admins.push({ id, password, name });
        return res.json({ msg: "Admin Created ✅" });
    }
    await Admin.create({ id, password, name });
    res.json({ msg: "Admin Created ✅" });
});

// ================= LOGIN =================

app.post("/login", async (req, res) => {
    const { id, password, role } = req.body;

    if (!dbReady) {
        if (role === "admin") {
            const admin = memStore.admins.find(a => a.id === id && a.password === password);
            if (!admin) return res.json({ status: false });
            return res.json({ status: true, user: admin });
        } else {
            const user = memStore.users.find(u => u.id === id && u.password === password);
            if (!user) return res.json({ status: false });
            return res.json({ status: true, user });
        }
    }

    if (role === "admin") {
        const admin = await Admin.findOne({ id, password });
        if (!admin) return res.json({ status: false });
        return res.json({ status: true, user: admin });
    } else {
        const user = await User.findOne({ id, password });
        if (!user) return res.json({ status: false });
        return res.json({ status: true, user });
    }
});

// ================= SESSIONS =================

app.get("/sessions", async (req, res) => {
    if (!dbReady) return res.json(memStore.sessions);
    const sessions = await Session.find();
    res.json(sessions);
});

app.post("/create-session", async (req, res) => {
    const { title, candidates } = req.body;
    if (!dbReady) {
        memStore.sessions.push({
            _id: `session_${Date.now()}`,
            title,
            status: "active",
            candidates
        });
        return res.json({ msg: "Session Created ✅" });
    }
    await Session.create({ title, status: "active", candidates });
    res.json({ msg: "Session Created ✅" });
});

app.post("/close-session", async (req, res) => {
    const { sessionId } = req.body;
    if (!dbReady) {
        memStore.sessions = memStore.sessions.filter(s => s._id !== sessionId);
        memStore.votes = memStore.votes.filter(v => v.sessionId !== sessionId);
        return res.json({ msg: "Session Deleted ✅" });
    }
    await Session.findByIdAndDelete(sessionId);
    await Vote.deleteMany({ sessionId });
    res.json({ msg: "Session Deleted ✅" });
});

// ================= VOTING =================

app.post("/vote", async (req, res) => {
    const { userId, sessionId, candidateIndex } = req.body;

    try {
        if (!dbReady) {
            const already = memStore.votes.find(v => v.userId === userId && v.sessionId === sessionId);
            if (already) return res.json({ status: false, msg: "Already voted ❌" });

            const session = memStore.sessions.find(s => s._id === sessionId);
            if (!session) return res.json({ status: false, msg: "Session not found" });
            if (session.status === "closed") return res.json({ status: false, msg: "Election closed" });

            session.candidates[candidateIndex].votes += 1;
            memStore.votes.push({ userId, sessionId, candidateIndex });

            const user = memStore.users.find(u => u.id === userId);
            if (user) user.hasVoted.push(sessionId);

            return res.json({ status: true, msg: "Vote Counted ✅" });
        }

        const already = await Vote.findOne({ userId, sessionId });
        if (already) return res.json({ status: false, msg: "Already voted ❌" });

        const session = await Session.findById(sessionId);
        if (!session) return res.json({ status: false, msg: "Session not found" });
        if (session.status === "closed") return res.json({ status: false, msg: "Election closed" });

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

app.use((err, req, res, next) => {
    console.error("Unhandled error:", err.message);
    res.status(500).json({ status: false, msg: "Server error" });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} 🚀`);
});
