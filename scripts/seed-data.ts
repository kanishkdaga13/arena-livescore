/** Static reference data for the Arena seed. Edit freely; run `npm run seed:generate` afterwards. */

export const COLLEGES = [
  { short: "BPHC", name: "BITS Pilani, Hyderabad Campus", city: "Hyderabad", color: "#f97316" },
  { short: "BITS-P", name: "BITS Pilani, Pilani Campus", city: "Pilani", color: "#2563eb" },
  { short: "BITS-G", name: "BITS Pilani, K K Birla Goa Campus", city: "Goa", color: "#0891b2" },
  { short: "IITH", name: "IIT Hyderabad", city: "Sangareddy", color: "#ea580c" },
  { short: "IIITH", name: "IIIT Hyderabad", city: "Hyderabad", color: "#7c3aed" },
  { short: "NITW", name: "NIT Warangal", city: "Warangal", color: "#16a34a" },
  { short: "OU", name: "Osmania University", city: "Hyderabad", color: "#b91c1c" },
  { short: "JNTUH", name: "JNTU Hyderabad", city: "Hyderabad", color: "#0f766e" },
  { short: "CBIT", name: "Chaitanya Bharathi Institute of Technology", city: "Hyderabad", color: "#ca8a04" },
  { short: "VNRVJIET", name: "VNR Vignana Jyothi Institute", city: "Hyderabad", color: "#db2777" },
  { short: "MU", name: "Mahindra University", city: "Hyderabad", color: "#dc2626" },
  { short: "IFHE", name: "ICFAI Foundation for Higher Education", city: "Hyderabad", color: "#4f46e5" },
  { short: "VCE", name: "Vasavi College of Engineering", city: "Hyderabad", color: "#65a30d" },
  { short: "MGIT", name: "Mahatma Gandhi Institute of Technology", city: "Hyderabad", color: "#0284c7" },
  { short: "WOX", name: "Woxsen University", city: "Hyderabad", color: "#9333ea" },
];

/** Approximate coordinates around the BITS Hyderabad campus — confirm on site before the fest. */
export const VENUES = [
  { key: "cricket", name: "Cricket Ground", short: "Cricket", kind: "ground", lat: 17.5463, lng: 78.5701, directions: "Behind the Sports Complex, past the Budh Bhavan hostel road." },
  { key: "football", name: "Football Ground", short: "Football", kind: "ground", lat: 17.5452, lng: 78.5689, directions: "Next to the athletics track, opposite the main Sports Complex." },
  { key: "track", name: "Athletics Track", short: "Track", kind: "track", lat: 17.5449, lng: 78.5684, directions: "400 m track around the football ground." },
  { key: "hockey", name: "Hockey Ground", short: "Hockey", kind: "ground", lat: 17.5470, lng: 78.5690, directions: "North end of the sports fields." },
  { key: "sac", name: "Sports Complex (Indoor)", short: "SC Indoor", kind: "hall", lat: 17.5443, lng: 78.5706, directions: "Main indoor complex: badminton courts and table tennis hall." },
  { key: "basketball", name: "Basketball Courts", short: "BB Courts", kind: "court", lat: 17.5440, lng: 78.5712, directions: "Floodlit courts beside the Sports Complex." },
  { key: "volleyball", name: "Volleyball Courts", short: "VB Courts", kind: "court", lat: 17.5437, lng: 78.5716, directions: "Beside the basketball courts." },
  { key: "tennis", name: "Tennis Courts", short: "Tennis", kind: "court", lat: 17.5458, lng: 78.5718, directions: "Hard courts near the Sports Complex entrance." },
  { key: "squash", name: "Squash Courts", short: "Squash", kind: "court", lat: 17.5445, lng: 78.5709, directions: "First floor of the Sports Complex." },
  { key: "pool", name: "Swimming Pool", short: "Pool", kind: "pool", lat: 17.5434, lng: 78.5703, directions: "Behind the Sports Complex. Swim caps compulsory." },
  { key: "kabaddi", name: "Kabaddi Court", short: "Kabaddi", kind: "court", lat: 17.5439, lng: 78.5694, directions: "Mat court near the football ground." },
  { key: "gym", name: "Gymnasium", short: "Gym", kind: "hall", lat: 17.5446, lng: 78.5700, directions: "Ground floor of the Sports Complex." },
  { key: "sac2", name: "Student Activity Centre", short: "SAC", kind: "hall", lat: 17.5428, lng: 78.5725, directions: "Chess, carrom and snooker in the SAC rooms." },
];

type Cat = {
  name: string;
  gender: "men" | "women" | "mixed" | "open";
  entry: "team" | "singles" | "doubles" | "individual";
  format: "league_knockout" | "knockout" | "league" | "heats" | "swiss";
  template?: "race" | "field" | "lifting";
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

export const SPORTS: SportSeed[] = [
  {
    slug: "cricket", name: "Cricket", template: "cricket", icon: "cricket", color: "#22c55e", team: true, weight: 2, venue: "cricket", squad: 13,
    config: { overs: 12, wickets: 10, points: { win: 2, draw: 1, loss: 0 } },
    rules: "- 12 overs a side, tennis-ball free, leather ball.\n- Maximum 3 overs per bowler.\n- Ties in knockouts are decided by a Super Over.\n- Points: win 2, tie/no result 1.",
    categories: [{ name: "Men", gender: "men", entry: "team", format: "league_knockout", progress: "ongoing" }],
  },
  {
    slug: "football", name: "Football", template: "goals", icon: "football", color: "#16a34a", team: true, weight: 2, venue: "football", squad: 14,
    config: { periods: 2, period_minutes: 35, points: { win: 3, draw: 1, loss: 0 } },
    rules: "- Two halves of 35 minutes (knockouts), 25 minutes (league).\n- Rolling substitutions.\n- Knockout draws go straight to penalties.\n- Points: win 3, draw 1.",
    categories: [
      { name: "Men", gender: "men", entry: "team", format: "league_knockout", progress: "ongoing" },
      { name: "Women", gender: "women", entry: "team", format: "knockout", config: { period_minutes: 20 }, progress: "ongoing" },
    ],
  },
  {
    slug: "hockey", name: "Hockey", template: "goals", icon: "hockey", color: "#0ea5e9", team: true, weight: 2, venue: "hockey", squad: 14,
    config: { periods: 4, period_minutes: 12, points: { win: 3, draw: 1, loss: 0 } },
    rules: "- Four quarters of 12 minutes.\n- Green card: 2 min, yellow card: 5 min suspension.\n- Knockout draws go to shoot-outs.",
    categories: [{ name: "Men", gender: "men", entry: "team", format: "knockout", progress: "ongoing" }],
  },
  {
    slug: "basketball", name: "Basketball", template: "basketball", icon: "basketball", color: "#f97316", team: true, weight: 2, venue: "basketball", squad: 10,
    config: { periods: 4, period_minutes: 10, points: { win: 2, draw: 1, loss: 0 } },
    rules: "- FIBA rules, 4 × 10 minute quarters.\n- Team foul penalty from the 5th foul in a quarter.\n- Overtime of 5 minutes on a tie.",
    categories: [
      { name: "Men", gender: "men", entry: "team", format: "league_knockout", progress: "ongoing" },
      { name: "Women", gender: "women", entry: "team", format: "knockout", progress: "ongoing" },
    ],
  },
  {
    slug: "volleyball", name: "Volleyball", template: "sets", icon: "volleyball", color: "#eab308", team: true, weight: 2, venue: "volleyball", squad: 10,
    config: { points_per_set: 25, final_set_points: 15, sets_to_win: 2, win_by: 2, points: { win: 2, draw: 0, loss: 0 } },
    rules: "- Best of 3 sets to 25 (deciding set to 15), win by 2.\n- Finals are best of 5.",
    categories: [
      { name: "Men", gender: "men", entry: "team", format: "league_knockout", progress: "ongoing" },
      { name: "Women", gender: "women", entry: "team", format: "knockout", progress: "ongoing" },
    ],
  },
  {
    slug: "throwball", name: "Throwball", template: "sets", icon: "throwball", color: "#a855f7", team: true, weight: 1, venue: "volleyball", squad: 10,
    config: { points_per_set: 15, sets_to_win: 2, win_by: 2 },
    rules: "- Best of 3 sets to 15, win by 2.\n- Ball must be caught and thrown within 3 seconds.",
    categories: [{ name: "Women", gender: "women", entry: "team", format: "knockout", progress: "ongoing" }],
  },
  {
    slug: "badminton", name: "Badminton", template: "sets", icon: "badminton", color: "#14b8a6", team: false, weight: 1, venue: "sac", squad: 1,
    config: { points_per_set: 21, sets_to_win: 2, win_by: 2, cap: 30 },
    rules: "- Best of 3 games to 21, win by 2, capped at 30.\n- BWF rules; feather shuttles from the quarter-finals.",
    categories: [
      { name: "Men's Singles", gender: "men", entry: "singles", format: "knockout", progress: "ongoing" },
      { name: "Women's Singles", gender: "women", entry: "singles", format: "knockout", progress: "done" },
      { name: "Men's Doubles", gender: "men", entry: "doubles", format: "knockout", progress: "early" },
      { name: "Mixed Doubles", gender: "mixed", entry: "doubles", format: "knockout", progress: "early" },
    ],
  },
  {
    slug: "table-tennis", name: "Table Tennis", template: "sets", icon: "table-tennis", color: "#ef4444", team: false, weight: 1, venue: "sac", squad: 1,
    config: { points_per_set: 11, sets_to_win: 3, win_by: 2 },
    rules: "- Best of 5 games to 11, win by 2.\n- ITTF service rules apply.",
    categories: [
      { name: "Men's Singles", gender: "men", entry: "singles", format: "knockout", progress: "done" },
      { name: "Women's Singles", gender: "women", entry: "singles", format: "knockout", progress: "ongoing" },
      { name: "Men's Doubles", gender: "men", entry: "doubles", format: "knockout", progress: "early" },
    ],
  },
  {
    slug: "tennis", name: "Tennis", template: "tennis", icon: "tennis", color: "#84cc16", team: false, weight: 1, venue: "tennis", squad: 1,
    config: { sets_to_win: 2, games_per_set: 6 },
    rules: "- Best of 3 tiebreak sets.\n- No-ad scoring may be used in early rounds.",
    categories: [
      { name: "Men's Singles", gender: "men", entry: "singles", format: "knockout", progress: "ongoing" },
      { name: "Women's Singles", gender: "women", entry: "singles", format: "knockout", progress: "early" },
    ],
  },
  {
    slug: "squash", name: "Squash", template: "sets", icon: "squash", color: "#06b6d4", team: false, weight: 1, venue: "squash", squad: 1,
    config: { points_per_set: 11, sets_to_win: 3, win_by: 2 },
    rules: "- Best of 5 games, PAR to 11, win by 2.",
    categories: [{ name: "Men's Singles", gender: "men", entry: "singles", format: "knockout", progress: "ongoing" }],
  },
  {
    slug: "kabaddi", name: "Kabaddi", template: "kabaddi", icon: "kabaddi", color: "#dc2626", team: true, weight: 2, venue: "kabaddi", squad: 10,
    config: { periods: 2, period_minutes: 20, points: { win: 2, draw: 1, loss: 0 } },
    rules: "- Two halves of 20 minutes.\n- 7 players on court, 3 substitutes.\n- All-out: 2 bonus points.",
    categories: [{ name: "Men", gender: "men", entry: "team", format: "knockout", progress: "ongoing" }],
  },
  {
    slug: "athletics", name: "Athletics", template: "race", icon: "athletics", color: "#f59e0b", team: false, weight: 1, venue: "track", squad: 1,
    config: {},
    rules: "- Electronic or hand timing; three throws/jumps in field events, best 8 get three more.\n- Top 3 from each heat qualify for the final.",
    categories: [
      { name: "100 m Men", gender: "men", entry: "individual", format: "heats", template: "race", progress: "done" },
      { name: "100 m Women", gender: "women", entry: "individual", format: "heats", template: "race", progress: "ongoing" },
      { name: "400 m Men", gender: "men", entry: "individual", format: "heats", template: "race", progress: "early" },
      { name: "Long Jump Men", gender: "men", entry: "individual", format: "heats", template: "field", progress: "done" },
      { name: "Shot Put Women", gender: "women", entry: "individual", format: "heats", template: "field", progress: "early" },
    ],
  },
  {
    slug: "swimming", name: "Swimming", template: "race", icon: "swimming", color: "#3b82f6", team: false, weight: 1, venue: "pool", squad: 1,
    config: {},
    rules: "- FINA rules. Two false starts not allowed; one start rule.\n- Heats seeded by entry time.",
    categories: [
      { name: "50 m Freestyle Men", gender: "men", entry: "individual", format: "heats", template: "race", progress: "done" },
      { name: "50 m Freestyle Women", gender: "women", entry: "individual", format: "heats", template: "race", progress: "early" },
      { name: "100 m Breaststroke Men", gender: "men", entry: "individual", format: "heats", template: "race", progress: "early" },
    ],
  },
  {
    slug: "chess", name: "Chess", template: "chess", icon: "chess", color: "#e5e7eb", team: true, weight: 1, venue: "sac2", squad: 5,
    config: { boards: 4, points: { win: 2, draw: 1, loss: 0 } },
    rules: "- Team event, 4 boards, Swiss system over 4 rounds.\n- Rapid 15+10.\n- Tie-breaks: match points, then board points.",
    categories: [{ name: "Open Team", gender: "open", entry: "team", format: "swiss", progress: "done" }],
  },
  {
    slug: "powerlifting", name: "Powerlifting", template: "lifting", icon: "powerlifting", color: "#64748b", team: false, weight: 1, venue: "gym", squad: 1,
    config: {},
    rules: "- Three attempts each at squat, bench press and deadlift.\n- Total = best good lift of each. Bodyweight breaks ties.",
    categories: [
      { name: "−66 kg Men", gender: "men", entry: "individual", format: "heats", template: "lifting", progress: "done" },
      { name: "−83 kg Men", gender: "men", entry: "individual", format: "heats", template: "lifting", progress: "early" },
      { name: "−63 kg Women", gender: "women", entry: "individual", format: "heats", template: "lifting", progress: "early" },
    ],
  },
  {
    slug: "carrom", name: "Carrom", template: "frames", icon: "carrom", color: "#d97706", team: false, weight: 1, venue: "sac2", squad: 1,
    config: { frames_to_win: 2, unit: "Board" },
    rules: "- Best of 3 games of 25 points or 8 boards.\n- ICF rules.",
    categories: [{ name: "Open Singles", gender: "open", entry: "singles", format: "knockout", progress: "done" }],
  },
  {
    slug: "snooker", name: "Snooker", template: "frames", icon: "snooker", color: "#15803d", team: false, weight: 1, venue: "sac2", squad: 1,
    config: { frames_to_win: 2, unit: "Frame" },
    rules: "- Best of 3 frames (final best of 5).\n- 6-red format in early rounds.",
    categories: [{ name: "Open Singles", gender: "open", entry: "singles", format: "knockout", progress: "ongoing" }],
  },
];

export const FIRST_M = ["Aarav", "Vihaan", "Arjun", "Sai", "Reyansh", "Krishna", "Ishaan", "Rohan", "Aditya", "Karthik", "Rahul", "Nikhil", "Varun", "Siddharth", "Abhinav", "Tanmay", "Harsha", "Pranav", "Rishi", "Yash", "Aniket", "Dev", "Kabir", "Manish", "Teja", "Vamsi", "Srikar", "Akhil", "Naveen", "Om"];
export const FIRST_W = ["Ananya", "Diya", "Saanvi", "Aditi", "Ishita", "Meera", "Kavya", "Sneha", "Pooja", "Riya", "Tanvi", "Shreya", "Nandini", "Lakshmi", "Harini", "Divya", "Keerthi", "Sahithi", "Aishwarya", "Neha", "Priya", "Bhavya", "Sanjana", "Mahi", "Tara"];
export const LAST = ["Reddy", "Sharma", "Rao", "Iyer", "Gupta", "Naidu", "Verma", "Patel", "Menon", "Kumar", "Singh", "Joshi", "Desai", "Chowdary", "Nair", "Agarwal", "Bhat", "Kulkarni", "Mishra", "Varma", "Pillai", "Goud", "Shetty", "Das", "Mehta"];
