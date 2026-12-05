/**
 * Demo-only stand-in for the AI worker (VAD → ASR → LLM JSON extraction).
 * In production the Python worker writes `transcripts` and `call_insights`;
 * the web app only reads them. These scenarios mirror real telecalling
 * conversations for a Pune travel agency.
 */
import type { LanguageCode, Sentiment, Temperature } from "./types";
import { addDays } from "./utils";

export interface ScenarioOutput {
  language: LanguageCode;
  transcript: string;
  need: string;
  budget: string | null;
  next_step: string;
  follow_up_in_days: number | null;
  temperature: Temperature;
  sentiment: Sentiment;
  doubts: string[];
  objections: string[];
  summary: string;
  suggested_message: string;
  coaching_tip: string;
  stage: string;
  durationRange: [number, number];
}

interface Ctx {
  name: string;
  rep: string;
  biz: string;
}

type Scenario = (c: Ctx) => ScenarioOutput;

const first = (n: string) => n.split(" ")[0];

export const SCENARIOS: Scenario[] = [
  // 1 — Goa family package, hot
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Rep: Hello, this is ${rep} from ${biz}. You had enquired about our Goa package?
Customer: Yes, we are four people: me, my wife and two kids. We want to leave on 25th December.
Rep: Great. We have a 3 nights / 4 days package with hotel, breakfast and sightseeing included.
Customer: Our budget is around forty to fifty thousand. Is the hotel close to the beach?
Rep: Yes, it is just five minutes from Calangute beach, and there is a swimming pool for the kids.
Customer: That sounds good. Please send the details and photos on WhatsApp, I will confirm tomorrow evening.
Rep: Sure, sending them right away. Thank you!`,
    need: "Goa 3N/4D family package for 4 (2 adults, 2 kids) from 25 Dec",
    budget: "₹40,000–50,000",
    next_step: "Send package details and hotel photos on WhatsApp; customer to confirm tomorrow evening",
    follow_up_in_days: 1,
    temperature: "hot",
    sentiment: "positive",
    doubts: ["Is the hotel close to the beach?"],
    objections: [],
    summary: `${first(name)} wants a Goa 3N/4D family trip for 4 from 25 Dec with a ₹40–50k budget. Hotel near Calangute beach answered the main doubt. Will confirm tomorrow evening after seeing details.`,
    suggested_message: `Hi ${first(name)}, this is ${biz}. Here is the Goa 3N/4D family package (2 adults + 2 kids) from 25 Dec: hotel near Calangute beach, breakfast, sightseeing and pickup-drop. Sharing hotel photos and the final price now. Talk tomorrow evening!`,
    coaching_tip: "Good discovery on group size and dates. Next time, create urgency: mention that 25 Dec hotel inventory sells out fast.",
    stage: "Interested",
    durationRange: [180, 320],
  }),
  // 2 — Kashmir honeymoon, warm with price objection
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Rep: Hello, this is ${rep} from ${biz}. You had asked about a Kashmir honeymoon package?
Customer: Yes, we are planning for January, around 5 to 6 days.
Rep: Perfect, our 5N/6D package covers a Srinagar houseboat, Gulmarg and Pahalgam.
Customer: What is the price? Online I saw packages for 65 thousand.
Rep: Ours is 78 thousand, but it includes airport pickup, the houseboat stay and Gulmarg gondola tickets.
Customer: Hmm, it is a bit high. And will there definitely be snow in January?
Rep: January is peak snow season, Gulmarg is guaranteed.
Customer: Okay, I will discuss with my wife and let you know. Please send the itinerary.`,
    need: "Kashmir 5N/6D honeymoon package in January",
    budget: "~₹65,000–80,000",
    next_step: "Send itinerary with inclusions compared against online price; call back in 2 days",
    follow_up_in_days: 2,
    temperature: "warm",
    sentiment: "neutral",
    doubts: ["Will there definitely be snow in January?"],
    objections: ["Online price (₹65k) looks cheaper than ours (₹78k)"],
    summary: `${first(name)} is planning a January Kashmir honeymoon, 5N/6D. Compared our ₹78k price with ₹65k online; we explained the inclusions. Will discuss with spouse.`,
    suggested_message: `Hi ${first(name)}, this is ${biz}. Attaching your Kashmir honeymoon itinerary (5N/6D: Srinagar houseboat, Gulmarg, Pahalgam). Airport pickup, houseboat stay and Gulmarg gondola tickets are included, which online packages charge extra for. January is peak snow season in Gulmarg. Happy to answer any questions!`,
    coaching_tip: "Handle price objections with a line-by-line inclusion comparison in writing. Offer a honeymoon add-on (candle-light dinner) instead of a discount.",
    stage: "Contacted",
    durationRange: [200, 380],
  }),
  // 3 — Shirdi group bus, hot
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Rep: Hello, this is ${rep} from ${biz}. You called about the Shirdi bus?
Customer: Yes, we are a group of twelve and want to go to Shirdi next Saturday.
Rep: We have an AC pushback bus from Pune to Shirdi that leaves at 6 am.
Customer: How much per person? We need it under fifteen hundred.
Rep: For a group it is fourteen fifty per person, return included.
Customer: Okay, please send the seat layout, we all want to sit together.
Rep: Sure, sending it now. We will need an advance of five thousand.`,
    need: "Pune–Shirdi AC bus, group of 12, next Saturday, return",
    budget: "Under ₹1,500 per person",
    next_step: "Send seat layout and collect ₹5,000 advance",
    follow_up_in_days: 1,
    temperature: "hot",
    sentiment: "positive",
    doubts: ["Can the whole group sit together?"],
    objections: [],
    summary: `Group of 12 wants Pune–Shirdi AC bus next Saturday, return. Quoted ₹1,450/person, within budget. Needs seat layout; ₹5,000 advance to confirm.`,
    suggested_message: `Hi ${first(name)}, this is ${biz}. Shirdi group booking (12 people, Saturday 6 am, AC pushback from Pune): ₹1,450 per person, return included. Sharing the seat layout now, we will block 12 seats together for you. ₹5,000 advance confirms the booking.`,
    coaching_tip: "Great close. Send a UPI payment link in the same message so the advance comes in today.",
    stage: "Visit/Demo",
    durationRange: [120, 220],
  }),
  // 4 — Ashtavinayak seniors, warm
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Rep: Hello sir, this is ${rep} from ${biz}. You called about the Ashtavinayak yatra.
Customer: Yes, we are fifteen senior citizens from our society. Can it be done in two days?
Rep: Yes, it is a two-day yatra with a night stay at Ranjangaon.
Customer: Is the bus AC? And we need vegetarian food.
Rep: It is an AC bus, and all meals are pure vegetarian.
Customer: What is the cost?
Rep: Three thousand five hundred per person, all inclusive.
Customer: I will check in our society meeting and tell you on Sunday.`,
    need: "Ashtavinayak 2-day yatra for 15 senior citizens",
    budget: "₹3,500 per person quoted",
    next_step: "Customer to confirm after society meeting on Sunday",
    follow_up_in_days: 4,
    temperature: "warm",
    sentiment: "positive",
    doubts: ["Is the bus AC?", "Is the food pure vegetarian?"],
    objections: ["Needs approval from the society committee"],
    summary: `Society group of 15 seniors interested in a 2-day Ashtavinayak yatra. Confirmed AC bus and pure veg food. Quoted ₹3,500 each; decision after Sunday's society meeting.`,
    suggested_message: `Hello ${first(name)} ji, this is ${biz}. Ashtavinayak 2-day yatra: AC bus, pure vegetarian meals, night stay at Ranjangaon. ₹3,500 per person, all inclusive. Sharing the brochure for your society meeting.`,
    coaching_tip: "For senior groups, mention medical-kit and step-free darshan help. It is often the deciding factor for families.",
    stage: "Interested",
    durationRange: [150, 260],
  }),
  // 5 — English, corporate offsite, hot
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Rep: Hi, this is ${rep} from ${biz}. You'd filled the form for a corporate offsite?
Customer: Yes, we're about 40 people, looking at Lonavala for a 2-day offsite in mid-January.
Rep: Great. We have resort options with conference halls and team-building activities.
Customer: Budget is around 6,000 per head including stay and food. Can you do a bus from Hinjewadi?
Rep: Yes, a 45-seater AC coach from Hinjewadi is included.
Customer: Perfect. Please email a formal quote with two resort options by Friday. I need to get approval from HR.`,
    need: "Lonavala 2-day corporate offsite for 40 people, mid-January, with transport from Hinjewadi",
    budget: "~₹6,000 per head (~₹2.4 lakh total)",
    next_step: "Email formal quote with 2 resort options by Friday",
    follow_up_in_days: 3,
    temperature: "hot",
    sentiment: "positive",
    doubts: ["Is transport from Hinjewadi included?"],
    objections: ["Needs HR approval"],
    summary: `Corporate team of 40 wants a 2-day Lonavala offsite in mid-January at about ₹6k a head, including a coach from Hinjewadi. Asked for a formal quote with 2 resorts by Friday for HR approval.`,
    suggested_message: `Hi ${first(name)}, thanks for your time today. As discussed, we'll send a formal quote for a 2-day Lonavala offsite (40 pax, mid-Jan) with 2 resort options, conference hall, team-building activities and a 45-seater AC coach from Hinjewadi, by Friday. — ${biz}`,
    coaching_tip: "Ask who else signs off besides HR, and offer a short call with the decision-maker to walk through the quote.",
    stage: "Visit/Demo",
    durationRange: [240, 420],
  }),
  // 6 — Kerala, cold exploring
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Rep: Hello, this is ${rep} from ${biz}. You had enquired about a Kerala package?
Customer: Yes, I was just checking, nothing is fixed yet.
Rep: Have you thought about dates? March and April also have good weather.
Customer: Not sure, I need to talk to my family. Maybe in the summer vacation.
Rep: Any budget range in mind?
Customer: Can't say right now. Just send me the brochure.`,
    need: "Kerala family trip, just exploring, possibly summer vacation",
    budget: null,
    next_step: "Send Kerala brochure; check back in 2 weeks",
    follow_up_in_days: 14,
    temperature: "cold",
    sentiment: "neutral",
    doubts: [],
    objections: ["Will discuss with family", "No dates or budget yet"],
    summary: `${first(name)} is only exploring a Kerala trip, maybe in the summer vacation. No dates or budget yet. Asked for a brochure.`,
    suggested_message: `Hi ${first(name)}, this is ${biz}. Sharing our Kerala brochure: Munnar, Alleppey houseboat and Kovalam. Early bookings get the best houseboats for the summer vacation. Let us know once you decide with your family!`,
    coaching_tip: "With exploring leads, ask one anchoring question (number of travellers or month) so the lead can be qualified next time.",
    stage: "Contacted",
    durationRange: [60, 130],
  }),
  // 7 — Mahabaleshwar weekend, warm
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Rep: Hello, this is ${rep} from ${biz}. You asked about a Mahabaleshwar weekend?
Customer: Yes, there are two of us and we wanted to go this Saturday and Sunday.
Rep: Hotels are almost full this weekend, but I can get you a valley-view room.
Customer: How much will it cost? Up to fifteen thousand is fine.
Rep: With the car it will be fourteen thousand five hundred.
Customer: Okay, but I need to check with my husband. Call me on Saturday morning.`,
    need: "Mahabaleshwar weekend for a couple, this Saturday–Sunday",
    budget: "Up to ₹15,000",
    next_step: "Call back Saturday morning to confirm the valley-view room",
    follow_up_in_days: 2,
    temperature: "warm",
    sentiment: "positive",
    doubts: ["Total cost including car?"],
    objections: ["Needs to check with husband"],
    summary: `Couple wants a Mahabaleshwar weekend this Saturday–Sunday, budget ₹15k. Offered a valley-view room with car for ₹14,500. Call back Saturday morning.`,
    suggested_message: `Hello ${first(name)}, this is ${biz}. Mahabaleshwar weekend for 2: valley-view room + car for ₹14,500. Only a few rooms are left this weekend, let us know if you want to confirm.`,
    coaching_tip: "Scarcity was mentioned. Offer to hold the room for 2 hours with a small token amount to lock the sale.",
    stage: "Interested",
    durationRange: [100, 200],
  }),
  // 8 — Nagpur sleeper tickets, cold
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Rep: Hello, this is ${rep} from ${biz}.
Customer: Yes, I wanted to know the fare for a Pune to Nagpur sleeper bus.
Rep: The AC sleeper is eighteen hundred, non-AC is twelve hundred.
Customer: On the booking app it shows sixteen hundred.
Rep: Our bus has charging points and blankets, and it arrives on time.
Customer: Okay, I will think about it and let you know.`,
    need: "Pune–Nagpur sleeper bus ticket",
    budget: "~₹1,600",
    next_step: "Share bus amenities and timings; low priority",
    follow_up_in_days: 5,
    temperature: "cold",
    sentiment: "neutral",
    doubts: [],
    objections: ["Cheaper fare on aggregator apps"],
    summary: `Price enquiry for a Pune–Nagpur sleeper. Compared our ₹1,800 AC fare to ₹1,600 on an app. Not committed.`,
    suggested_message: `Hi ${first(name)}, this is ${biz}. Pune to Nagpur AC sleeper: ₹1,800, departs 9 pm, with blankets and charging points, and it arrives on time. Let us know if you need a seat.`,
    coaching_tip: "For price shoppers, mention the direct-booking benefit (free date change) rather than defending the price.",
    stage: "Contacted",
    durationRange: [45, 110],
  }),
  // 9 — Dubai, warm with passport doubt
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Rep: Hi, this is ${rep} from ${biz}. You called about a Dubai package?
Customer: Yes, we want to go in February with the family, four people.
Rep: We have a 4N/5D package with Burj Khalifa, desert safari and a Dhow cruise included.
Customer: Will you handle the visa? And my son's passport expires in March, is that okay?
Rep: Yes, we handle the visa. The passport needs 6 months validity, so it will need renewal.
Customer: I see. What is the total?
Rep: Approximately 1.6 lakh for four, flights included.
Customer: Okay, I will sort out the passport and let you know.`,
    need: "Dubai 4N/5D family package for 4 in February, with visa",
    budget: "~₹1.6 lakh for 4",
    next_step: "Customer to renew son's passport; follow up next week",
    follow_up_in_days: 7,
    temperature: "warm",
    sentiment: "positive",
    doubts: ["Will a passport expiring in March work?", "Is visa handled by us?"],
    objections: ["Passport renewal pending"],
    summary: `Family of 4 wants a Dubai 4N/5D trip in February, about ₹1.6L with flights and visa. Son's passport expires in March and needs renewal first.`,
    suggested_message: `Hi ${first(name)}, this is ${biz}. Dubai 4N/5D family package (4 people, Feb): Burj Khalifa, desert safari, Dhow cruise, visa and flights included, approx ₹1.6 lakh. Note: passports need at least 6 months validity, so please renew your son's passport. We can help with the Tatkal process.`,
    coaching_tip: "Offer help with the passport (Tatkal checklist). Removing blockers keeps the deal moving.",
    stage: "Interested",
    durationRange: [180, 300],
  }),
  // 10 — refund complaint, negative
  ({ name, rep, biz }) => ({
    language: "en",
    transcript: `Customer: I cancelled my Konkan trip last month and the refund still hasn't come.
Rep: Sorry about that sir, this is ${rep} from ${biz}. Could you share your booking number?
Customer: I have called three times and nobody answers. This is not right.
Rep: I understand. I will talk to accounts today and update you.
Customer: Tell me by this evening, otherwise I will write an online review.`,
    need: "Refund for cancelled Konkan trip",
    budget: null,
    next_step: "Escalate to accounts today and update the customer by evening",
    follow_up_in_days: 0,
    temperature: "cold",
    sentiment: "negative",
    doubts: ["When will the refund arrive?"],
    objections: ["Unhappy with the delay and unanswered calls"],
    summary: `Upset customer: refund for last month's cancelled Konkan trip is still pending after 3 calls. Threatening an online review. Escalate to accounts and update by evening.`,
    suggested_message: `Hello ${first(name)}, this is ${biz}. We sincerely apologise for the delay. We have escalated your Konkan trip refund to our accounts team today and will update you by this evening for sure.`,
    coaching_tip: "Good empathy. Always give the customer a specific time for the update, and ask the owner to call personally if a refund is over 7 days late.",
    stage: "Lost",
    durationRange: [90, 180],
  }),
];

export function runScenario(index: number, ctx: Ctx, callDate: Date) {
  const s = SCENARIOS[index % SCENARIOS.length]!(ctx);
  const follow =
    s.follow_up_in_days === null
      ? null
      : (() => {
          const d = addDays(callDate, s.follow_up_in_days);
          d.setHours(s.follow_up_in_days === 0 ? 18 : 11, 0, 0, 0);
          return d.toISOString();
        })();
  return { ...s, follow_up_date: follow };
}

/** Rough tokens: ~2,700 input + 500 output per call (PRD assumption). */
export function estimateTokens(transcript: string) {
  return 2200 + Math.round(transcript.length / 3) + 450 + Math.floor(Math.random() * 120);
}

/** Cost model from PRD unit economics. */
export const COST = {
  asrPerSecond: 25 / (2250 * 60), // ₹25 per 2,250 min/user
  llmPerToken: 70 / (780 * 3200), // ₹70 per 780 calls × ~3.2k tokens
  agentPerMinute: 1.75,
};
