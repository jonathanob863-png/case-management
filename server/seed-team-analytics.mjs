import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const DEPARTMENTS = ["Intelligence", "Investigations", "Compliance", "Operations", "Technology"];
const REGIONS = ["AMER", "LATAM", "EMEA", "APAC"];
const ROLES = ["Analyst", "Senior Analyst", "Team Lead", "Manager", "Director", "Coordinator", "Specialist"];
const CONTRACT_TYPES = ["Full-Time", "Contract", "Part-Time"];
const SALARY_BANDS = ["30-50k", "50-70k", "70-90k", "90-120k", "120k+"];
const TRAVEL_FREQ = ["None", "Low", "Medium", "High"];
const EXIT_REASONS = ["Better Opportunity", "Compensation", "Work-Life Balance", "Management", "Career Growth", "Relocation", "Personal Reasons", "Retirement"];

const firstNames = ["James","Sarah","Michael","Emma","David","Olivia","Robert","Sophia","William","Isabella","Daniel","Mia","Alexander","Charlotte","Ethan","Amelia","Benjamin","Harper","Lucas","Evelyn","Mason","Abigail","Logan","Emily","Jacob","Elizabeth","Liam","Sofia","Noah","Avery","Carlos","Maria","Pedro","Ana","Luis","Valentina","Diego","Camila","Raj","Priya","Amit","Neha","Kenji","Yuki","Wei","Mei","Ahmed","Fatima","Omar","Layla"];
const lastNames = ["Smith","Johnson","Williams","Brown","Jones","Garcia","Miller","Davis","Rodriguez","Martinez","Anderson","Taylor","Thomas","Hernandez","Moore","Martin","Jackson","Thompson","White","Lopez","Lee","Gonzalez","Harris","Clark","Lewis","Robinson","Walker","Perez","Hall","Young","Allen","Sanchez","Wright","King","Scott","Green","Baker","Adams","Nelson","Hill","Ramirez","Campbell","Mitchell","Roberts","Carter","Phillips","Evans","Turner","Torres","Parker"];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randDec(min, max) { return (Math.random() * (max - min) + min).toFixed(1); }

const employees = [];
const now = Date.now();

for (let i = 0; i < 80; i++) {
  const isActive = Math.random() > 0.25; // 75% active, 25% exited
  const dept = pick(DEPARTMENTS);
  const region = pick(REGIONS);
  const satisfactionScore = isActive ? randDec(2.0, 5.0) : randDec(1.0, 3.5);
  const performanceScore = randDec(1.5, 5.0);
  const engagementScore = randDec(1.5, 5.0);
  const overtimeHours = randDec(0, 25);
  const joinDate = now - rand(180, 2500) * 86400000;
  const exitDate = !isActive ? now - rand(1, 180) * 86400000 : null;
  const tenureDays = (isActive ? now : exitDate) - joinDate;
  const tenureMonths = Math.round(tenureDays / (86400000 * 30));
  const attritionRisk = !isActive ? "N/A" : (parseFloat(satisfactionScore) <= 2.5 || parseFloat(overtimeHours) > 20) ? "High" : (parseFloat(satisfactionScore) <= 3.5) ? "Medium" : "Low";
  const casesCompleted = rand(5, 200);
  const trainingHours = randDec(0, 120);
  const avgCaseTime = randDec(2, 40);
  const lastReviewDate = now - rand(1, 180) * 86400000;

  employees.push([
    `EMP-${String(i + 1).padStart(4, "0")}`,           // employeeId
    `${pick(firstNames)} ${pick(lastNames)}`,            // name
    dept,                                                 // department
    region,                                               // region
    pick(ROLES),                                          // role
    tenureMonths,                                         // tenure (months)
    satisfactionScore,                                    // satisfactionScore
    performanceScore,                                     // performanceScore
    engagementScore,                                      // engagementScore
    overtimeHours,                                        // overtimeHours
    pick(TRAVEL_FREQ),                                    // travelFrequency
    pick(CONTRACT_TYPES),                                 // contractType
    pick(SALARY_BANDS),                                   // salaryBand
    attritionRisk,                                        // attritionRisk
    isActive ? 1 : 0,                                     // isActive
    lastReviewDate,                                       // lastReviewDate
    joinDate,                                             // joinDate
    exitDate,                                             // exitDate
    !isActive ? pick(EXIT_REASONS) : null,                // exitReason
    trainingHours,                                        // trainingHours
    casesCompleted,                                       // casesCompleted
    avgCaseTime,                                          // avgCaseTime
    null,                                                 // certifications
    null,                                                 // notes
    now,                                                  // createdAt
    now,                                                  // updatedAt
  ]);
}

// Clear existing data
await conn.execute("DELETE FROM team_analytics");

// Insert all employees
for (const emp of employees) {
  await conn.execute(
    `INSERT INTO team_analytics (employeeId, name, department, region, role, tenure, satisfactionScore, performanceScore, engagementScore, overtimeHours, travelFrequency, contractType, salaryBand, attritionRisk, isActive, lastReviewDate, joinDate, exitDate, exitReason, trainingHours, casesCompleted, avgCaseTime, certifications, notes, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    emp
  );
}

console.log(`Seeded ${employees.length} team analytics records`);
const [active] = await conn.execute("SELECT COUNT(*) as cnt FROM team_analytics WHERE isActive = 1");
const [exited] = await conn.execute("SELECT COUNT(*) as cnt FROM team_analytics WHERE isActive = 0");
console.log(`Active: ${active[0].cnt}, Exited: ${exited[0].cnt}`);

await conn.end();
