const express = require("express");
const fs = require("fs");
const multer = require("multer");
const path = require("path");
const app = express();

app.use(express.static(__dirname));
app.use("/uploads", express.static("uploads"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

if (!fs.existsSync("uploads")) fs.mkdirSync("uploads");

const storage = multer.diskStorage({
    destination: "uploads/",
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

const DB = "./db.json";
let sessions = new Set(); 

const load = () => {
    if (!fs.existsSync(DB)) {
        fs.writeFileSync(DB, JSON.stringify({ 
            lessons: [], 
            classes: { "IV-3": [], "IV-4": [], "III-1": [] },
            subjects: ["Математика", "Српски језик", "Физика", "Географија", "Историја"],
            config: { adminUser: "stefanmihajlovic", adminPass: "stefanmihajloviccc", profilePic: "" } 
        }));
    }
    return JSON.parse(fs.readFileSync(DB));
};
const save = (d) => fs.writeFileSync(DB, JSON.stringify(d, null, 2));

function auth(req, res, next) {
    if (["/login"].includes(req.path) || req.path.startsWith("/uploads")) return next();
    if (!sessions.has("admin")) return res.redirect("/login");
    next();
}
app.use(auth);

/* --- LAYOUT --- */
const layout = (title, content, activePage = "", currentClass = "IV-3", currentSubject = "") => {
    const db = load();
    const classOptions = Object.keys(db.classes).map(c => `<option value="${c}" ${c === currentClass ? 'selected' : ''}>${c}</option>`).join("");
    const subjectOptions = db.subjects.map(s => `<option value="${s}" ${s === currentSubject ? 'selected' : ''}>${s}</option>`).join("");
    const myPic = db.config.profilePic ? `/uploads/${db.config.profilePic}` : "https://www.w3schools.com/howto/img_avatar.png";

    return `
    <html lang="sr"><head><meta charset="UTF-8">
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        :root { --es-blue: #1a4b7c; --es-light: #f8fafc; --es-border: #e2e8f0; --es-text: #1e293b; }
        body { margin: 0; font-family: 'Segoe UI', sans-serif; background: var(--es-light); display: flex; flex-direction: column; height: 100vh; overflow: hidden; font-size: 13px; color: var(--es-text); }
        .navbar { height: 48px; background: var(--es-blue); color: white; display: flex; align-items: center; padding: 0 15px; z-index: 100; }
        .logo { font-weight: bold; font-size: 16px; width: 180px; cursor: pointer; display: flex; align-items: center; gap: 8px; }
        .nav-selectors { display: flex; gap: 10px; margin-left: 20px; }
        .nav-selectors select { background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.2); color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px; outline: none; }
        .user-area { margin-left: auto; display: flex; align-items: center; gap: 10px; cursor: pointer; }
        .user-avatar { width: 30px; height: 30px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(255,255,255,0.3); }
        .main { display: flex; flex: 1; overflow: hidden; }
        .sidebar { width: 200px; background: white; border-right: 1px solid var(--es-border); display: flex; flex-direction: column; }
        .sidebar-item { padding: 12px 20px; color: #64748b; text-decoration: none; border-left: 3px solid transparent; }
        .sidebar-item:hover { background: #f1f5f9; color: var(--es-blue); }
        .sidebar-item.active { background: #eff6ff; color: var(--es-blue); border-left-color: var(--es-blue); font-weight: 600; }
        .content { flex: 1; padding: 20px; overflow-y: auto; }
        
        .btn { padding: 8px 14px; border-radius: 4px; cursor: pointer; border: none; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; }
        .btn-primary { background: var(--es-blue); color: white; }
        .btn-edit { background: #f1f5f9; color: #475569; padding: 5px 9px; }
        .btn-del { background: #fee2e2; color: #ef4444; padding: 5px 9px; }
        
        table { width: 100%; border-collapse: collapse; background: white; margin-top: 15px; border-radius: 8px; overflow: hidden; border: 1px solid var(--es-border); }
        th { background: #f8fafc; text-align: left; padding: 12px; border-bottom: 2px solid var(--es-border); color: #64748b; }
        td { padding: 12px; border-bottom: 1px solid var(--es-border); }

        .modal { display: none; position: fixed; z-index: 1000; left: 0; top: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); align-items: center; justify-content: center; }
        .modal-body { background: white; padding: 25px; border-radius: 10px; width: 380px; text-align: center; box-shadow: 0 15px 30px rgba(0,0,0,0.3); }
        
        .tab-nav { display: flex; border-bottom: 1px solid var(--es-border); margin-bottom: 15px; background: white; }
        .tab-btn { padding: 12px 25px; cursor: pointer; color: #64748b; border-bottom: 2px solid transparent; font-weight: 600; }
        .tab-btn.active { color: var(--es-blue); border-bottom-color: var(--es-blue); }
        .tab-content { display: none; }
        .tab-content.active { display: block; }
    </style>
    <script>
        function updateCtx(type, val) {
            const url = new URL(window.location);
            url.searchParams.set(type, val);
            window.location.href = url.href;
        }
        function openTab(name) {
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.getElementById('tab-'+name).classList.add('active');
            event.currentTarget.classList.add('active');
        }
        function showModal(id) { document.getElementById(id).style.display = 'flex'; }
        function hideModal(id) { document.getElementById(id).style.display = 'none'; }

        function editLesson(id, oldTopic) {
            const t = prompt("Измените наставну јединицу:", oldTopic);
            if(t) window.location.href = "/lesson/edit/" + id + "?topic=" + encodeURIComponent(t);
        }
        function editEntry(id, oldNote) {
            const n = prompt("Измените белешку:", oldNote);
            if(n !== null) window.location.href = "/student-entry/edit/" + id + "?note=" + encodeURIComponent(n);
        }
    </script>
    </head>
    <body>
        <div class="navbar">
            <div class="logo" onclick="window.location='/'"><i class="fas fa-graduation-cap"></i> есДневник</div>
            <div class="nav-selectors">
                <select onchange="updateCtx('class', this.value)">${classOptions}</select>
                <select onchange="updateCtx('subject', this.value)"><option value="">Предмет...</option>${subjectOptions}</select>
            </div>
            <div class="user-area" onclick="window.location='/my-profile'">
                <span>Стефан М.</span><img src="${myPic}" class="user-avatar">
            </div>
        </div>
        <div class="main">
            <div class="sidebar">
                <a href="/dashboard?class=${currentClass}&subject=${currentSubject}" class="sidebar-item ${activePage==='dashboard'?'active':''}"><i class="fas fa-th-large"></i> Дневник рада</a>
                <a href="/students?class=${currentClass}&subject=${currentSubject}" class="sidebar-item ${activePage==='students'?'active':''}"><i class="fas fa-user-friends"></i> Именик ученика</a>
                <a href="/logout" class="sidebar-item" style="margin-top:auto; color:#ef4444;"><i class="fas fa-power-off"></i> Одјава</a>
            </div>
            <div class="content">
                <h2 style="margin-top:0;">${title}</h2>
                ${content}
            </div>
        </div>
    </body></html>`;
};

/* --- DASHBOARD --- */
app.get("/dashboard", (req, res) => {
    const db = load(); const cls = req.query.class || "IV-3"; const currentSubj = req.query.subject || "";
    const lessonRows = db.lessons.filter(l => l.className === cls).reverse().map(l => `
        <tr>
            <td><b>${l.subject}</b></td>
            <td>${l.topic}</td>
            <td>${l.date}</td>
            <td>
                <div style="display:flex; gap:8px;">
                    <button class="btn btn-edit" onclick="editLesson('${l.id}', '${l.topic}')"><i class="fas fa-edit"></i></button>
                    <form method="POST" action="/lesson/delete/${l.id}" style="margin:0;"><button class="btn btn-del"><i class="fas fa-trash"></i></button></form>
                </div>
            </td>
        </tr>`).join("");

    const pageContent = `
        <button class="btn btn-primary" onclick="showModal('m-lesson')"><i class="fas fa-plus"></i> УПИШИ ЧАС</button>
        
        <table>
            <thead><tr><th>Предмет</th><th>Наставна јединица</th><th>Датум</th><th>Акције</th></tr></thead>
            <tbody>${lessonRows || '<tr><td colspan="4" style="text-align:center; color:#94a3b8;">Нема уписаних часова за ово одељење.</td></tr>'}</tbody>
        </table>

        <!-- MODAL ZA UPIS CASA -->
        <div id="m-lesson" class="modal"><div class="modal-body">
            <h3>Упиши нови час</h3>
            <form method="POST" action="/lesson/add?class=${cls}">
                <select name="subject" style="width:100%; padding:12px; margin-bottom:12px; border:1px solid #ddd; border-radius:5px;">
                    ${db.subjects.map(s => `<option ${s === currentSubj ? 'selected' : ''}>${s}</option>`).join("")}
                </select>
                <input name="topic" placeholder="Наставна јединица..." required style="width:100%; padding:12px; margin-bottom:20px; border:1px solid #ddd; border-radius:5px;">
                <div style="display:flex; gap:10px;">
                    <button class="btn btn-primary" style="flex:1;">САЧУВАЈ ЧАС</button>
                    <button type="button" class="btn btn-light" style="flex:1; background:#f1f5f9;" onclick="hideModal('m-lesson')">ОДУСТАНИ</button>
                </div>
            </form>
        </div></div>`;

    res.send(layout("Дневник рада", pageContent, "dashboard", cls, currentSubj));
});

/* --- ACTIONS --- */
app.post("/lesson/add", (req, res) => {
    let db = load();
    db.lessons.push({ id: Date.now().toString(), className: req.query.class, subject: req.body.subject, topic: req.body.topic, date: new Date().toLocaleDateString('sr-RS') });
    save(db); res.redirect(req.header('Referer'));
});

app.get("/lesson/edit/:id", (req, res) => {
    let db = load();
    const l = db.lessons.find(x => x.id === req.params.id);
    if(l) l.topic = req.query.topic;
    save(db); res.redirect(req.header('Referer'));
});

app.post("/lesson/delete/:id", (req, res) => {
    let db = load();
    db.lessons = db.lessons.filter(l => l.id !== req.params.id);
    save(db); res.redirect(req.header('Referer'));
});

/* --- STUDENT PROFILE --- */
app.get("/student/:id", (req, res) => {
    const db = load(); const cls = req.query.class; const subj = req.query.subject || "Опште";
    const s = db.classes[cls].find(x => x.id == req.params.id);

    const renderTable = (type) => s.grades.filter(g => g.type === type).map(g => `
        <tr>
            <td>${g.subject}</td>
            <td><b>${g.value}</b></td>
            <td>${g.note || '/'}</td>
            <td>${g.date}</td>
            <td>
                <div style="display:flex; gap:8px;">
                    <button class="btn btn-edit" onclick="editEntry('${g.entryId}', '${g.note}')"><i class="fas fa-edit"></i></button>
                    <form method="POST" action="/student-entry/delete/${g.entryId}" style="margin:0;"><button class="btn btn-del"><i class="fas fa-trash"></i></button></form>
                </div>
            </td>
        </tr>`).reverse().join("");

    res.send(layout(s.name, `
        <div class="tab-nav">
            <div class="tab-btn active" onclick="openTab('оцене')">Оцене</div>
            <div class="tab-btn" onclick="openTab('активност')">Активност</div>
            <div class="tab-btn" onclick="openTab('владање')">Владање</div>
        </div>

        <div id="tab-оцене" class="tab-content active">
            <button class="btn btn-primary" onclick="showModal('m-ocena')"><i class="fas fa-plus"></i> ДОДАЈ ОЦЕНУ</button>
            <table><thead><tr><th>Предмет</th><th>Оцена</th><th>Белешка</th><th>Датум</th><th>Акције</th></tr></thead><tbody>${renderTable('оцене')}</tbody></table>
        </div>

        <div id="tab-активност" class="tab-content">
            <button class="btn btn-primary" onclick="showModal('m-akt')"><i class="fas fa-plus"></i> ДОДАЈ АКТИВНОСТ</button>
            <table><thead><tr><th>Предмет</th><th>Симбол</th><th>Белешка</th><th>Датум</th><th>Акције</th></tr></thead><tbody>${renderTable('активност')}</tbody></table>
        </div>

        <div id="tab-владање" class="tab-content">
            <button class="btn btn-primary" onclick="showModal('m-vlad')"><i class="fas fa-plus"></i> ДОДАЈ НАПОМЕНУ</button>
            <table><thead><tr><th>Предмет</th><th>Тип</th><th>Напомена</th><th>Датум</th><th>Акције</th></tr></thead><tbody>${renderTable('владање')}</tbody></table>
        </div>

        <!-- MODAL OCENA -->
        <div id="m-ocena" class="modal"><div class="modal-body">
            <h3>Унос оцене - ${subj}</h3>
            <form method="POST" action="/student/${s.id}/add?class=${cls}&subject=${subj}&type=оцене">
                <input type="hidden" name="val" id="val-o" required>
                <div style="display:flex; justify-content:center; gap:10px; margin:20px 0;">
                    ${[5,4,3,2,1].map(n => `<button type="button" class="btn" style="width:45px; height:45px; border:1px solid #ddd; font-size:16px;" onclick="document.getElementById('val-o').value='${n}'; this.parentElement.querySelectorAll('button').forEach(b=>b.style.background='white'); this.style.background='#1a4b7c'; this.style.color='white'">${n}</button>`).join("")}
                </div>
                <input name="note" placeholder="Белешка..." style="width:100%; padding:12px; margin-bottom:20px; border:1px solid #ddd; border-radius:5px;">
                <div style="display:flex; gap:10px;"><button class="btn btn-primary" style="flex:1;">САЧУВАЈ</button><button type="button" class="btn btn-light" onclick="hideModal('m-ocena')">ОТКАЖИ</button></div>
            </form>
        </div></div>

        <!-- MODAL AKTIVNOST -->
        <div id="m-akt" class="modal"><div class="modal-body">
            <h3>Активност - ${subj}</h3>
            <form method="POST" action="/student/${s.id}/add?class=${cls}&subject=${subj}&type=активност">
                <input type="hidden" name="val" id="val-a" required>
                <div style="display:flex; justify-content:center; gap:15px; margin:20px 0;">
                    <button type="button" class="btn" style="font-size:25px;" onclick="document.getElementById('val-a').value='😊'; this.style.transform='scale(1.2)'">😊</button>
                    <button type="button" class="btn" style="font-size:25px;" onclick="document.getElementById('val-a').value='😐'; this.style.transform='scale(1.2)'">😐</button>
                    <button type="button" class="btn" style="font-size:25px;" onclick="document.getElementById('val-a').value='🙁'; this.style.transform='scale(1.2)'">🙁</button>
                </div>
                <input name="note" placeholder="Белешка..." style="width:100%; padding:12px; margin-bottom:20px; border:1px solid #ddd; border-radius:5px;">
                <div style="display:flex; gap:10px;"><button class="btn btn-primary" style="flex:1;">САЧУВАЈ</button><button type="button" class="btn btn-light" onclick="hideModal('m-akt')">ОТКАЖИ</button></div>
            </form>
        </div></div>

        <!-- MODAL VLADANJE -->
        <div id="m-vlad" class="modal"><div class="modal-body">
            <h3>Нова напомена - ${subj}</h3>
            <form method="POST" action="/student/${s.id}/add?class=${cls}&subject=${subj}&type=владање">
                <input type="hidden" name="val" value="Напомена">
                <textarea name="note" placeholder="Упишите напомену..." style="width:100%; height:100px; padding:12px; margin-bottom:20px; border:1px solid #ddd; border-radius:5px;"></textarea>
                <div style="display:flex; gap:10px;"><button class="btn btn-primary" style="flex:1;">САЧУВАЈ</button><button type="button" class="btn btn-light" onclick="hideModal('m-vlad')">ОТКАЖИ</button></div>
            </form>
        </div></div>
    `, "students", cls, subj));
});

/* --- OSTALO --- */
app.post("/student/${s.id}/add", (req, res) => {
    let db = load(); const s = db.classes[req.query.class].find(x => x.id == req.params.id);
    s.grades.push({ entryId: Date.now().toString(), subject: req.query.subject || "Опште", value: req.body.val, type: req.query.type, note: req.body.note, date: new Date().toLocaleDateString('sr-RS') });
    save(db); res.redirect(req.header('Referer'));
});

app.get("/student-entry/edit/:entryId", (req, res) => {
    let db = load();
    Object.values(db.classes).flat().forEach(s => {
        const entry = s.grades.find(g => g.entryId === req.params.entryId);
        if(entry) entry.note = req.query.note;
    });
    save(db); res.redirect(req.header('Referer'));
});

app.post("/student-entry/delete/:entryId", (req, res) => {
    let db = load();
    Object.values(db.classes).flat().forEach(s => { s.grades = s.grades.filter(g => g.entryId !== req.params.entryId); });
    save(db); res.redirect(req.header('Referer'));
});

app.get("/students", (req, res) => {
    const db = load(); const cls = req.query.class || "IV-3";
    const cards = (db.classes[cls] || []).map(s => `
        <div style="background:white; border:1px solid #e2e8f0; padding:15px; border-radius:8px; text-align:center; box-shadow: 0 2px 5px rgba(0,0,0,0.05);">
            <img src="${s.image ? '/uploads/'+s.image : 'https://api.dicebear.com/7.x/initials/svg?seed='+s.name}" style="width:70px; height:70px; border-radius:50%; margin-bottom:12px; border: 2px solid #f1f5f9;">
            <h4 style="margin:5px 0; color:var(--es-blue);">${s.name}</h4>
            <a href="/student/${s.id}?class=${cls}&subject=${req.query.subject}" class="btn btn-primary" style="text-decoration:none; display:block; margin-top:12px; justify-content:center;">ПРОФИЛ</a>
        </div>`).join("");
    res.send(layout("Именик ученика", `<div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap:20px;">${cards}</div>`, "students", cls, req.query.subject));
});

app.get("/my-profile", (req, res) => {
    const db = load();
    res.send(layout("Мој профил", `
        <div style="background:white; padding:30px; border-radius:10px; border:1px solid var(--es-border); max-width:420px; text-align:center; margin: 0 auto; box-shadow: 0 4px 10px rgba(0,0,0,0.05);">
            <img src="${db.config.profilePic ? '/uploads/'+db.config.profilePic : 'https://www.w3schools.com/howto/img_avatar.png'}" style="width:130px; height:130px; border-radius:50%; object-fit:cover; border:4px solid var(--es-blue); margin-bottom:15px;">
            <h3>Стефан Михајловић</h3>
            <p style="color:#64748b; margin-top:0;">Администратор система</p>
            <form method="POST" action="/my-profile/pic" enctype="multipart/form-data" style="margin-top:25px; border-top:1px solid #eee; padding-top:20px;">
                <label style="display:block; margin-bottom:10px; font-weight:600;">Промени слику профила:</label>
                <input type="file" name="image" required style="margin-bottom:15px;"><br>
                <button class="btn btn-primary" style="width:100%; justify-content:center;">АЖУРИРАЈ ФОТОГРАФИЈУ</button>
            </form>
        </div>`));
});

app.post("/my-profile/pic", upload.single("image"), (req, res) => {
    let db = load(); if(req.file) db.config.profilePic = req.file.filename;
    save(db); res.redirect("/my-profile");
});

app.get("/login", (req, res) => {
    res.send(`<body style="background:var(--es-blue); display:flex; align-items:center; justify-content:center; height:100vh; font-family:'Segoe UI',sans-serif;">
        <form method="POST" style="background:white; padding:40px; border-radius:12px; text-align:center; width:320px; box-shadow: 0 10px 25px rgba(0,0,0,0.2);">
            <i class="fas fa-graduation-cap" style="font-size:40px; color:var(--es-blue); margin-bottom:15px;"></i>
            <h2 style="color:var(--es-blue); margin-top:0;">есДневник</h2>
            <input name="user" placeholder="Корисничко име" style="margin-bottom:12px; width:100%; padding:12px; border:1px solid #ddd; border-radius:6px;"><br>
            <input name="password" type="password" placeholder="Лозинка" style="margin-bottom:25px; width:100%; padding:12px; border:1px solid #ddd; border-radius:6px;"><br>
            <button class="btn btn-primary" style="width:100%; padding:14px; justify-content:center; font-size:14px;">ПРИЈАВИ СЕ</button>
        </form></body>`);
});

app.post("/login", (req, res) => {
    const db = load();
    if(req.body.user === db.config.adminUser && req.body.password === db.config.adminPass) {
        sessions.add("admin");
        res.redirect("/");
    } else {
        res.send("<script>alert('Погрешни подаци!'); window.location='/login';</script>");
    }
});

app.get("/logout", (req, res) => { sessions.delete("admin"); res.redirect("/login"); });
app.get("/", (req, res) => res.redirect("/dashboard"));

app.listen(5000, () => console.log("Сервер је покренут на http://localhost:5000"));
