/** Static reference data for the Arena seed. Edit freely; run `npm run seed:generate` afterwards. */

/**
 * Colleges confirmed as past Arena participants in public sources (see docs/research.md):
 * BITS Hyderabad events page (2017/2018), IIIT Hyderabad newsletter (2019 football),
 * Mahindra University news (2025 swimming), BITS Hyderabad student newspaper (2025 friendlies).
 */
export const COLLEGES = [
  { short: "BPHC", name: "BITS Pilani, Hyderabad Campus", city: "Hyderabad", color: "#f97316" },
  { short: "BITS Goa", name: "BITS Pilani, K K Birla Goa Campus", city: "Goa", color: "#0891b2" },
  { short: "BITS Dubai", name: "BITS Pilani, Dubai Campus", city: "Dubai", color: "#ca8a04" },
  { short: "IITH", name: "IIT Hyderabad", city: "Sangareddy", color: "#ea580c" },
  { short: "IITM", name: "IIT Madras", city: "Chennai", color: "#7f1d1d" },
  { short: "IITK", name: "IIT Kanpur", city: "Kanpur", color: "#1d4ed8" },
  { short: "NITW", name: "NIT Warangal", city: "Warangal", color: "#16a34a" },
  { short: "NITT", name: "NIT Tiruchirappalli", city: "Tiruchirappalli", color: "#0f766e" },
  { short: "IIITH", name: "IIIT Hyderabad", city: "Hyderabad", color: "#7c3aed" },
  { short: "JNTUH", name: "JNTU Hyderabad", city: "Hyderabad", color: "#0284c7" },
  { short: "OU", name: "Osmania University", city: "Hyderabad", color: "#b91c1c" },
  { short: "IARE", name: "Institute of Aeronautical Engineering", city: "Hyderabad", color: "#4f46e5" },
  { short: "MU", name: "Mahindra University", city: "Hyderabad", color: "#dc2626" },
  { short: "VNR", name: "VNR Vignana Jyothi Institute of Engineering and Technology", city: "Hyderabad", color: "#db2777" },
  { short: "NALSAR", name: "NALSAR University of Law", city: "Hyderabad", color: "#65a30d" },
  { short: "Loyola", name: "Loyola College", city: "Hyderabad", color: "#9333ea" },
];

/** Approximate coordinates around the BITS Hyderabad campus — confirm on site before the fest. */
export const VENUES = [
  { key: "cricket", name: "Cricket Ground", short: "Cricket", kind: "ground", lat: 17.5463, lng: 78.5701, directions: "Behind the Sports Complex, past the Budh Bhavan hostel road." },
  { key: "football", name: "Football Ground", short: "Football", kind: "ground", lat: 17.5452, lng: 78.5689, directions: "Next to the athletics track, opposite the main Sports Complex." },
  { key: "skating", name: "Skating Rink", short: "Skating", kind: "rink", lat: 17.5449, lng: 78.5684, directions: "Beside the football ground." },
  { key: "khokho", name: "Kho Kho Court", short: "Kho Kho", kind: "court", lat: 17.5441, lng: 78.5690, directions: "Next to the kabaddi court." },
  { key: "hockey", name: "Hockey Ground", short: "Hockey", kind: "ground", lat: 17.5470, lng: 78.5690, directions: "North end of the sports fields." },
  { key: "sac", name: "Sports Complex (Indoor)", short: "SC Indoor", kind: "hall", lat: 17.5443, lng: 78.5706, directions: "Main indoor complex: badminton courts and table tennis hall." },
  { key: "basketball", name: "Basketball Courts", short: "BB Courts", kind: "court", lat: 17.5440, lng: 78.5712, directions: "Floodlit courts beside the Sports Complex." },
  { key: "volleyball", name: "Volleyball Courts", short: "VB Courts", kind: "court", lat: 17.5437, lng: 78.5716, directions: "Beside the basketball courts." },
  { key: "tennis", name: "Tennis Courts", short: "Tennis", kind: "court", lat: 17.5458, lng: 78.5718, directions: "Hard courts near the Sports Complex entrance." },
  { key: "squash", name: "Squash Courts", short: "Squash", kind: "court", lat: 17.5445, lng: 78.5709, directions: "First floor of the Sports Complex." },
  { key: "pool", name: "Swimming Pool", short: "Pool", kind: "pool", lat: 17.5434, lng: 78.5703, directions: "Behind the Sports Complex. Swim caps compulsory." },
  { key: "kabaddi", name: "Kabaddi Court", short: "Kabaddi", kind: "court", lat: 17.5439, lng: 78.5694, directions: "Mat court near the football ground." },
  { key: "gym", name: "Gymnasium", short: "Gym", kind: "hall", lat: 17.5446, lng: 78.5700, directions: "Ground floor of the Sports Complex." },
  { key: "sac2", name: "Student Activity Centre", short: "SAC", kind: "hall", lat: 17.5428, lng: 78.5725, directions: "Chess, carrom, snooker and pool in the SAC rooms." },
];

type Cat = {
  name: string;
  gender: "men" | "women" | "mixed" | "open";
  entry: "team" | "singles" | "doubles" | "individual";
  format: "league_knockout" | "knockout" | "league" | "heats" | "swiss";
  template?: "race" | "field" | "lifting" | "frames" | "sets";
  /** typical result for simulated individual events (seconds or kg) */
  base?: number;
  config?: Record<string, unknown>;
  /** status of the whole category at seed time */
  progress: "done" | "ongoing" | "early";
};

export type SportSeed = {
  slug: string;
  name: string;
  template: string;
  icon: string;
  color: string;
  team: boolean;
  weight: number;
  venue: string;
  squad: number;
  config: Record<string, unknown>;
  rules: string;
  categories: Cat[];
};

/**
 * Sports list from the official Arena 2026 scoreboard page (arena-bitsh.com/scoreboards).
 * Boys/Girls splits follow the last published category list (Arena 2019 on knowafest).
 * Team racket events (badminton, tennis, table tennis) are team ties scored rubber by rubber,
 * as on the BITS Hyderabad events page ("table tennis (team)", "tennis (team)").
 * Formats, overs, set counts and rules text are sensible defaults: confirm against the rulebook.
 */
export const SPORTS: SportSeed[] = [
  {
    slug: "cricket", name: "Cricket", template: "cricket", icon: "cricket", color: "#22c55e", team: true, weight: 2, venue: "cricket", squad: 13,
    config: { overs: 12, wickets: 10, points: { win: 2, draw: 1, loss: 0 } },
    rules: "- Limited-overs format; overs per side announced in the fixtures.\n- Ties in knockouts are decided by a Super Over.\n- Points: win 2, tie/no result 1.",
    categories: [{ name: "Boys", gender: "men", entry: "team", format: "league_knockout", progress: "ongoing" }],
  },
  {
    slug: "football", name: "Football", template: "goals", icon: "football", color: "#16a34a", team: true, weight: 2, venue: "football", squad: 14,
    config: { periods: 2, period_minutes: 25, points: { win: 3, draw: 1, loss: 0 } },
    rules: "- Two halves; length announced per round.\n- Rolling substitutions.\n- Knockout draws go straight to penalties.\n- Points: win 3, draw 1.",
    categories: [
      { name: "Boys", gender: "men", entry: "team", format: "league_knockout", progress: "ongoing" },
      { name: "Girls", gender: "women", entry: "team", format: "knockout", config: { period_minutes: 15 }, progress: "ongoing" },
    ],
  },
  {
    slug: "hockey", name: "Hockey", template: "goals", icon: "hockey", color: "#0ea5e9", team: true, weight: 2, venue: "hockey", squad: 14,
    config: { periods: 4, period_minutes: 12, points: { win: 3, draw: 1, loss: 0 } },
    rules: "- Four quarters.\n- Green card: 2 min, yellow card: 5 min suspension.\n- Knockout draws go to shoot-outs.",
    categories: [{ name: "Boys", gender: "men", entry: "team", format: "knockout", progress: "ongoing" }],
  },
  {
    slug: "basketball", name: "Basketball", template: "basketball", icon: "basketball", color: "#f97316", team: true, weight: 2, venue: "basketball", squad: 10,
    config: { periods: 4, period_minutes: 10, points: { win: 2, draw: 1, loss: 0 } },
    rules: "- FIBA rules, 4 quarters.\n- Team foul penalty from the 5th foul in a quarter.\n- Overtime on a tie.",
    categories: [
      { name: "Boys", gender: "men", entry: "team", format: "league_knockout", progress: "ongoing" },
      { name: "Girls", gender: "women", entry: "team", format: "knockout", progress: "ongoing" },
    ],
  },
  {
    slug: "volleyball", name: "Volleyball", template: "sets", icon: "volleyball", color: "#eab308", team: true, weight: 2, venue: "volleyball", squad: 10,
    config: { points_per_set: 25, final_set_points: 15, sets_to_win: 2, win_by: 2, points: { win: 2, draw: 0, loss: 0 } },
    rules: "- Best of 3 sets to 25 (deciding set to 15), win by 2.\n- Finals may be best of 5.",
    categories: [
      { name: "Boys", gender: "men", entry: "team", format: "league_knockout", progress: "ongoing" },
      { name: "Girls", gender: "women", entry: "team", format: "knockout", progress: "ongoing" },
    ],
  },
  {
    slug: "throwball", name: "Throwball", template: "sets", icon: "throwball", color: "#a855f7", team: true, weight: 1, venue: "volleyball", squad: 10,
    config: { points_per_set: 15, sets_to_win: 2, win_by: 2 },
    rules: "- Best of 3 sets to 15, win by 2.",
    categories: [{ name: "Girls", gender: "women", entry: "team", format: "knockout", progress: "ongoing" }],
  },
  {
    slug: "badminton", name: "Badminton", template: "frames", icon: "badminton", color: "#14b8a6", team: true, weight: 1, venue: "sac", squad: 5,
    config: { frames_to_win: 2, unit: "Rubber" },
    rules: "- Team tie of singles and doubles rubbers; first to win the majority of rubbers wins the tie.\n- Each rubber best of 3 games to 21 (BWF rules).",
    categories: [
      { name: "Boys", gender: "men", entry: "team", format: "knockout", progress: "ongoing" },
      { name: "Girls", gender: "women", entry: "team", format: "knockout", progress: "done" },
      { name: "Mixed Doubles", gender: "mixed", entry: "doubles", format: "knockout", template: "sets", config: { points_per_set: 21, sets_to_win: 2, win_by: 2, cap: 30 }, progress: "early" },
    ],
  },
  {
    slug: "table-tennis", name: "Table Tennis", template: "frames", icon: "table-tennis", color: "#ef4444", team: true, weight: 1, venue: "sac", squad: 4,
    config: { frames_to_win: 3, unit: "Rubber" },
    rules: "- Team tie, best of 5 rubbers.\n- Each rubber best of 5 games to 11 (ITTF rules).",
    categories: [
      { name: "Boys", gender: "men", entry: "team", format: "knockout", progress: "done" },
      { name: "Girls", gender: "women", entry: "team", format: "knockout", progress: "ongoing" },
    ],
  },
  {
    slug: "tennis", name: "Tennis", template: "frames", icon: "tennis", color: "#84cc16", team: true, weight: 1, venue: "tennis", squad: 4,
    config: { frames_to_win: 2, unit: "Rubber" },
    rules: "- Team tie of two singles and a doubles rubber.\n- Rubbers are one set or best of 3, as announced.",
    categories: [
      { name: "Boys", gender: "men", entry: "team", format: "knockout", progress: "ongoing" },
      { name: "Girls", gender: "women", entry: "team", format: "knockout", progress: "early" },
    ],
  },
  {
    slug: "squash", name: "Squash", template: "sets", icon: "squash", color: "#06b6d4", team: false, weight: 1, venue: "squash", squad: 1,
    config: { points_per_set: 11, sets_to_win: 3, win_by: 2 },
    rules: "- Best of 5 games, PAR to 11, win by 2.",
    categories: [
      { name: "Singles", gender: "open", entry: "singles", format: "knockout", progress: "ongoing" },
      { name: "Doubles", gender: "open", entry: "doubles", format: "knockout", progress: "early" },
    ],
  },
  {
    slug: "kabaddi", name: "Kabaddi", template: "kabaddi", icon: "kabaddi", color: "#dc2626", team: true, weight: 2, venue: "kabaddi", squad: 10,
    config: { periods: 2, period_minutes: 20, points: { win: 2, draw: 1, loss: 0 } },
    rules: "- Two halves.\n- 7 players on court.\n- All-out: 2 bonus points.",
    categories: [{ name: "Boys", gender: "men", entry: "team", format: "knockout", progress: "ongoing" }],
  },
  {
    slug: "kho-kho", name: "Kho Kho", template: "points", icon: "kho-kho", color: "#f43f5e", team: true, weight: 1, venue: "khokho", squad: 12,
    config: { period_label: "Innings", points: { win: 2, draw: 1, loss: 0 } },
    rules: "- Two innings per side, alternating chase and defence.\n- One point per defender tagged out.",
    categories: [{ name: "Boys", gender: "men", entry: "team", format: "knockout", progress: "early" }],
  },
  {
    slug: "frisbee", name: "Ultimate Frisbee", template: "points", icon: "frisbee", color: "#38bdf8", team: true, weight: 1, venue: "football", squad: 12,
    config: { target: 13, period_label: "Half", points: { win: 2, draw: 1, loss: 0 } },
    rules: "- Mixed teams, games to 13 points (or time cap).\n- Self-refereed under Spirit of the Game.",
    categories: [{ name: "Mixed", gender: "mixed", entry: "team", format: "knockout", progress: "ongoing" }],
  },
  {
    slug: "swimming", name: "Swimming", template: "race", icon: "swimming", color: "#3b82f6", team: false, weight: 1, venue: "pool", squad: 1,
    config: {},
    rules: "- FINA rules, one start rule.\n- Heats seeded by entry time; fastest qualify for the final.",
    categories: [
      { name: "50 m Backstroke Men", gender: "men", entry: "individual", format: "heats", template: "race", base: 30, progress: "done" },
      { name: "50 m Backstroke Women", gender: "women", entry: "individual", format: "heats", template: "race", base: 36, progress: "ongoing" },
      { name: "100 m Backstroke Men", gender: "men", entry: "individual", format: "heats", template: "race", base: 66, progress: "early" },
      { name: "100 m Breaststroke Women", gender: "women", entry: "individual", format: "heats", template: "race", base: 88, progress: "early" },
      { name: "200 m Individual Medley Men", gender: "men", entry: "individual", format: "heats", template: "race", base: 150, progress: "early" },
    ],
  },
  {
    slug: "skating", name: "Skating", template: "race", icon: "skating", color: "#fb923c", team: false, weight: 1, venue: "skating", squad: 1,
    config: {},
    rules: "- Speed skating time trials; distances announced on the day.",
    categories: [
      { name: "Speed Skating Men", gender: "men", entry: "individual", format: "heats", template: "race", base: 52, progress: "done" },
      { name: "Speed Skating Women", gender: "women", entry: "individual", format: "heats", template: "race", base: 60, progress: "early" },
    ],
  },
  {
    slug: "chess", name: "Chess", template: "chess", icon: "chess", color: "#e5e7eb", team: true, weight: 1, venue: "sac2", squad: 5,
    config: { boards: 4, points: { win: 2, draw: 1, loss: 0 } },
    rules: "- Team event over 4 boards, Swiss system.\n- Tie-breaks: match points, then board points.",
    categories: [{ name: "Open Team", gender: "open", entry: "team", format: "swiss", progress: "done" }],
  },
  {
    slug: "powerlifting", name: "Powerlifting", template: "lifting", icon: "powerlifting", color: "#64748b", team: false, weight: 1, venue: "gym", squad: 1,
    config: {},
    rules: "- Three attempts each at squat, bench press and deadlift.\n- Total = best good lift of each. Bodyweight breaks ties.",
    categories: [
      { name: "−66 kg Men", gender: "men", entry: "individual", format: "heats", template: "lifting", progress: "done" },
      { name: "−83 kg Men", gender: "men", entry: "individual", format: "heats", template: "lifting", progress: "early" },
    ],
  },
  {
    slug: "carrom", name: "Carrom", template: "frames", icon: "carrom", color: "#d97706", team: false, weight: 1, venue: "sac2", squad: 1,
    config: { frames_to_win: 2, unit: "Board" },
    rules: "- Best of 3 games.\n- ICF rules.",
    categories: [{ name: "Open", gender: "open", entry: "singles", format: "knockout", progress: "done" }],
  },
  {
    slug: "snooker", name: "Snooker", template: "frames", icon: "snooker", color: "#15803d", team: false, weight: 1, venue: "sac2", squad: 1,
    config: { frames_to_win: 2, unit: "Frame" },
    rules: "- Best of 3 frames (final best of 5).",
    categories: [{ name: "Open", gender: "open", entry: "singles", format: "knockout", progress: "ongoing" }],
  },
  {
    slug: "pool", name: "8 Ball Pool", template: "frames", icon: "pool", color: "#1e40af", team: false, weight: 1, venue: "sac2", squad: 1,
    config: { frames_to_win: 3, unit: "Rack" },
    rules: "- Race to 3 racks.\n- WPA 8-ball rules.",
    categories: [{ name: "Open", gender: "open", entry: "singles", format: "knockout", progress: "early" }],
  },
];

export const FIRST_M = ["Aarav", "Vihaan", "Arjun", "Sai", "Reyansh", "Krishna", "Ishaan", "Rohan", "Aditya", "Karthik", "Rahul", "Nikhil", "Varun", "Siddharth", "Abhinav", "Tanmay", "Harsha", "Pranav", "Rishi", "Yash", "Aniket", "Dev", "Kabir", "Manish", "Teja", "Vamsi", "Srikar", "Akhil", "Naveen", "Om"];
export const FIRST_W = ["Ananya", "Diya", "Saanvi", "Aditi", "Ishita", "Meera", "Kavya", "Sneha", "Pooja", "Riya", "Tanvi", "Shreya", "Nandini", "Lakshmi", "Harini", "Divya", "Keerthi", "Sahithi", "Aishwarya", "Neha", "Priya", "Bhavya", "Sanjana", "Mahi", "Tara"];
export const LAST = ["Reddy", "Sharma", "Rao", "Iyer", "Gupta", "Naidu", "Verma", "Patel", "Menon", "Kumar", "Singh", "Joshi", "Desai", "Chowdary", "Nair", "Agarwal", "Bhat", "Kulkarni", "Mishra", "Varma", "Pillai", "Goud", "Shetty", "Das", "Mehta"];
