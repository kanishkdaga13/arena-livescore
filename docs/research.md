# What the seed data is based on

The seed (`scripts/seed-data.ts` → `supabase/seed.sql`) uses public information about past Arena editions. Fixtures, scores, player names and podiums are **generated demo data**, not real results.

## Verified from public sources

| Fact | Source |
|---|---|
| Arena 2026 sports: Cricket, Basketball, Football, Tennis, Badminton, Volleyball, Kabaddi, Frisbee, Carrom, Chess, Hockey, Kho Kho, Powerlifting, Skating, 8 Ball Pool, Snooker, Squash, Swimming, Table Tennis, Throwball | [arena-bitsh.com/scoreboards](https://arena-bitsh.com/scoreboards) |
| Arena 2026 theme "Shadows Rising", tagline "South India's Largest Sports Festival", contact arena@hyderabad.bits-pilani.ac.in, Instagram @arena.bitsh | [arena-bitsh.com](https://arena-bitsh.com/) |
| Boys/Girls splits for football, basketball, volleyball, badminton (+ mixed), tennis, table tennis; squash singles and doubles; per-event entry fees (2019) | [knowafest: Arena 19](https://www.knowafest.com/explore/events/2018/12/1801-arena-19-birla-institute-technology-sciences-bits-pilani-hyderabad-campus-sports-festival) |
| Arena 2016 categories: girls-only throwball, boys-only cricket, football and hockey | [knowafest: Arena 16](https://www.knowafest.com/explore/events/2015/12/3010-arena-16-sports-fest-bits-pilani-hyderabad-campus) |
| First Arena in 2013; 3,000+ students in 2017; 3,500 contenders in 2018; visitors included NIT Warangal, NIT Trichy, IIT Madras, IIT Kanpur, JNTU, Osmania University, BITS Goa and BITS Dubai; host won chess, team TT and team tennis in 2018 | [BITS Hyderabad events page](https://www.bits-pilani.ac.in/hyderabad/events-festivals/) |
| 2019 football: 24 teams; IIIT Hyderabad beat IARE and BITS Goa on penalties, then lost the final to the host | [IIIT Hyderabad newsletter](https://blogs.iiit.ac.in/monthly_news/football-tournament-at-bits-hyderabad/) |
| Arena 2025 ran 6–9 February | [Ping, IIIT Hyderabad](https://pingiiit.org/2025/02/a-perspective-on-sports-in-iiit/) |
| Arena 2025 swimming events (50/100 m backstroke, 100 m breaststroke, 200 m IM, relays) and Mahindra University's 3-3-2 medal haul | [Mahindra University](https://www.mahindrauniversity.edu.in/events/mu-swimming-team-wins-medals-at-arena-2025/) |
| VNR, NALSAR, IIT Hyderabad and Loyola College play BPHC teams; campus has a squash court and a pool | [BITS Hyderabad student newspaper](https://bitshyd.news.blog/2025/02/05/an-update-on-arena-where-do-we-stand/) |

## Not verified (sensible defaults — check against the rulebook)

- Match formats: overs, halves, sets, groups vs knockouts, rubbers per team tie.
- Exact swimming, skating and powerlifting event lists and weight classes.
- Whether kho kho, kabaddi and hockey also have girls' events.
- Venue coordinates on the map (approximate, around the Sports Complex).
- Championship points (10/6/4, team sports ×2).
- Instagram and Threads (@arena.bitsh) block automated reading, so posts there were not used.
