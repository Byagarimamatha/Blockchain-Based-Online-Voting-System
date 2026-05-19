const defaultData = {
    currentSessionId: "session_01",
    sessions: [
        {
            id: "session_01",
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
    users: [
        { id: "user1", password: "123", name: "Raju", hasVoted: [] },
        { id: "user2", password: "123", name: "Farhan", hasVoted: [] },
        { id: "user3", password: "123", name: "Rancho", hasVoted: [] }
    ],
    admins: [
        { id: "admin", password: "admin", name: "Chief Election Officer" }
    ]
};

if (!localStorage.getItem('votingDB_v3')) {
    localStorage.setItem('votingDB_v3', JSON.stringify(defaultData));
}

function getDB() { return JSON.parse(localStorage.getItem('votingDB_v3')); }
function saveDB(data) { localStorage.setItem('votingDB_v3', JSON.stringify(data)); }
