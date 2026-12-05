/**
 * Demo-only stand-in for the AI worker (VAD → ASR → LLM JSON extraction).
 * In production the Python worker writes `transcripts` and `call_insights`;
 * the web app only reads them. These scenarios mirror real Marathi / Hindi /
 * Hinglish telecalling conversations for a Pune travel agency.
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
  // 1 — Marathi, Goa family package, hot
  ({ name, rep, biz }) => ({
    language: "mr",
    transcript: `Rep: नमस्कार, मी ${rep} बोलतोय ${biz} मधून. तुम्ही गोवा पॅकेजसाठी चौकशी केली होती ना?
Customer: हो हो, आम्ही चौघे आहोत, मी, बायको आणि दोन मुलं. २५ डिसेंबरला निघायचं आहे.
Rep: छान. ३ रात्री ४ दिवसांचं पॅकेज आहे, हॉटेल, नाश्ता आणि साईटसीईंग सगळं धरून.
Customer: बजेट साधारण चाळीस ते पन्नास हजार आहे. हॉटेल बीचच्या जवळ आहे का?
Rep: हो, कलंगुट बीचपासून फक्त पाच मिनिटांवर आहे. मुलांसाठी स्विमिंग पूल पण आहे.
Customer: मग ठीक आहे. मला WhatsApp वर डिटेल्स आणि फोटो पाठवा, उद्या संध्याकाळी फायनल करतो.
Rep: नक्की, आत्ताच पाठवतो. धन्यवाद!`,
    need: "Goa 3N/4D family package for 4 (2 adults, 2 kids) from 25 Dec",
    budget: "₹40,000–50,000",
    next_step: "Send package details and hotel photos on WhatsApp; customer to confirm tomorrow evening",
    follow_up_in_days: 1,
    temperature: "hot",
    sentiment: "positive",
    doubts: ["Is the hotel close to the beach?"],
    objections: [],
    summary: `${first(name)} wants a Goa 3N/4D family trip for 4 from 25 Dec with a ₹40–50k budget. Hotel near Calangute beach answered the main doubt. Will confirm tomorrow evening after seeing details.`,
    suggested_message: `नमस्कार ${first(name)} जी, ${biz} कडून. गोवा ३ रात्री / ४ दिवस फॅमिली पॅकेज (२ मोठे + २ मुलं), २५ डिसेंबरपासून: कलंगुट बीचजवळ हॉटेल, नाश्ता, साईटसीईंग आणि पिकअप-ड्रॉप. हॉटेलचे फोटो आणि अंतिम किंमत लगेच पाठवत आहोत. उद्या संध्याकाळी बोलूया. 🙏`,
    coaching_tip: "Good discovery on group size and dates. Next time, create urgency: mention that 25 Dec hotel inventory sells out fast.",
    stage: "Interested",
    durationRange: [180, 320],
  }),
  // 2 — Hinglish, Kashmir honeymoon, warm with price objection
  ({ name, rep, biz }) => ({
    language: "hinglish",
    transcript: `Rep: Hello, main ${rep} bol raha hoon ${biz} se. Aapne Kashmir honeymoon package ke baare mein poocha tha?
Customer: Haan, January mein jaana hai, 5-6 din ka plan hai.
Rep: Perfect, humara 5N/6D package hai, Srinagar houseboat, Gulmarg aur Pahalgam cover hota hai.
Customer: Price kya hai? Online toh 65 thousand mein dikh raha tha.
Rep: Humara 78 thousand hai, but usme flights se airport pickup, houseboat stay aur Gulmarg gondola tickets included hain.
Customer: Hmm, thoda zyada hai. Aur January mein snow pakka milega na?
Rep: January peak snow time hai sir, Gulmarg mein guaranteed.
Customer: Theek hai, main wife se discuss karke batata hoon. Itinerary bhej do.`,
    need: "Kashmir 5N/6D honeymoon package in January",
    budget: "~₹65,000–80,000",
    next_step: "Send itinerary with inclusions compared against online price; call back in 2 days",
    follow_up_in_days: 2,
    temperature: "warm",
    sentiment: "neutral",
    doubts: ["Will there definitely be snow in January?"],
    objections: ["Online price (₹65k) looks cheaper than ours (₹78k)"],
    summary: `${first(name)} is planning a January Kashmir honeymoon, 5N/6D. Compared our ₹78k price with ₹65k online; we explained the inclusions. Will discuss with spouse.`,
    suggested_message: `Hi ${first(name)} ji, ${biz} se. Aapka Kashmir honeymoon itinerary (5N/6D: Srinagar houseboat, Gulmarg, Pahalgam) attach kar raha hoon. Airport pickup, houseboat stay aur Gulmarg gondola tickets included hain, jo online packages mein alag se lagte hain. January mein Gulmarg mein snow guaranteed hai ❄️. Koi sawaal ho toh batayiye!`,
    coaching_tip: "Handle price objections with a line-by-line inclusion comparison in writing. Offer a honeymoon add-on (candle-light dinner) instead of a discount.",
    stage: "Contacted",
    durationRange: [200, 380],
  }),
  // 3 — Hindi, Shirdi group bus, hot
  ({ name, rep, biz }) => ({
    language: "hi",
    transcript: `Rep: नमस्ते, मैं ${rep}, ${biz} से। आपने शिरडी बस के लिए कॉल किया था?
Customer: हाँ जी, हमारा बारह लोगों का ग्रुप है, अगले शनिवार को शिरडी जाना है।
Rep: जी, पुणे से शिरडी एसी पुशबैक बस है, सुबह छह बजे निकलती है।
Customer: एक आदमी का कितना होगा? हमें पंद्रह सौ के अंदर चाहिए।
Rep: ग्रुप के लिए चौदह सौ पचास प्रति व्यक्ति, आना-जाना दोनों।
Customer: ठीक है, सीट लेआउट भेज दो, हम सब एक साथ बैठना चाहते हैं।
Rep: जी, अभी भेजता हूँ। एडवांस पाँच हज़ार देना होगा।`,
    need: "Pune–Shirdi AC bus, group of 12, next Saturday, return",
    budget: "Under ₹1,500 per person",
    next_step: "Send seat layout and collect ₹5,000 advance",
    follow_up_in_days: 1,
    temperature: "hot",
    sentiment: "positive",
    doubts: ["Can the whole group sit together?"],
    objections: [],
    summary: `Group of 12 wants Pune–Shirdi AC bus next Saturday, return. Quoted ₹1,450/person, within budget. Needs seat layout; ₹5,000 advance to confirm.`,
    suggested_message: `नमस्ते ${first(name)} जी, ${biz} से। शिरडी ग्रुप बुकिंग (12 लोग, शनिवार सुबह 6 बजे, पुणे से एसी पुशबैक): ₹1,450 प्रति व्यक्ति, आना-जाना। सीट लेआउट भेज रहा हूँ, आपकी पसंद की 12 सीटें साथ में ब्लॉक कर देंगे। कन्फर्म करने के लिए ₹5,000 एडवांस। 🙏`,
    coaching_tip: "Great close. Send a UPI payment link in the same message so the advance comes in today.",
    stage: "Visit/Demo",
    durationRange: [120, 220],
  }),
  // 4 — Marathi, Ashtavinayak seniors, warm
  ({ name, rep, biz }) => ({
    language: "mr",
    transcript: `Rep: नमस्कार काका, ${biz} मधून ${rep} बोलतोय. अष्टविनायक यात्रेबद्दल फोन केला होता.
Customer: हो, आमच्या सोसायटीतले पंधरा ज्येष्ठ नागरिक आहेत. दोन दिवसांत होईल का?
Rep: हो, दोन दिवसांची यात्रा आहे, रात्री मुक्काम रांजणगावला.
Customer: बस एसी आहे का? आणि जेवण शाकाहारी हवं.
Rep: एसी बस आहे, जेवण पूर्ण शाकाहारी आणि सात्त्विक.
Customer: किंमत किती?
Rep: प्रत्येकी साडेतीन हजार, सगळं धरून.
Customer: सोसायटीच्या मीटिंगमध्ये विचारून रविवारी सांगतो.`,
    need: "Ashtavinayak 2-day yatra for 15 senior citizens",
    budget: "₹3,500 per person quoted",
    next_step: "Customer to confirm after society meeting on Sunday",
    follow_up_in_days: 4,
    temperature: "warm",
    sentiment: "positive",
    doubts: ["Is the bus AC?", "Is the food pure vegetarian?"],
    objections: ["Needs approval from the society committee"],
    summary: `Society group of 15 seniors interested in a 2-day Ashtavinayak yatra. Confirmed AC bus and pure veg food. Quoted ₹3,500 each; decision after Sunday's society meeting.`,
    suggested_message: `नमस्कार ${first(name)} काका, ${biz} कडून. अष्टविनायक २ दिवस यात्रा: एसी बस, शुद्ध शाकाहारी जेवण, रांजणगावला मुक्काम. प्रत्येकी ₹३,५०० (सर्व समाविष्ट). सोसायटी मीटिंगसाठी माहितीपत्रक पाठवत आहे. 🙏`,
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
  // 6 — Hinglish, Kerala, cold exploring
  ({ name, rep, biz }) => ({
    language: "hinglish",
    transcript: `Rep: Hello, ${rep} from ${biz}. Kerala package ki enquiry thi aapki?
Customer: Haan bas aise hi dekh raha tha, abhi kuch fix nahi hai.
Rep: Koi dates socha hai? March-April mein bhi achha weather hota hai.
Customer: Pata nahi, family se baat karni padegi. Shayad summer vacation mein.
Rep: Koi budget range?
Customer: Abhi nahi bata sakta. Aap bas brochure bhej do.`,
    need: "Kerala family trip, just exploring, possibly summer vacation",
    budget: null,
    next_step: "Send Kerala brochure; check back in 2 weeks",
    follow_up_in_days: 14,
    temperature: "cold",
    sentiment: "neutral",
    doubts: [],
    objections: ["Will discuss with family", "No dates or budget yet"],
    summary: `${first(name)} is only exploring a Kerala trip, maybe in the summer vacation. No dates or budget yet. Asked for a brochure.`,
    suggested_message: `Hi ${first(name)} ji, ${biz} se. Kerala brochure share kar raha hoon: Munnar, Alleppey houseboat aur Kovalam. Summer vacation ke liye early booking pe best houseboats milte hain. Family ke saath decide karke batayiye 🙂`,
    coaching_tip: "With exploring leads, ask one anchoring question (number of travellers or month) so the lead can be qualified next time.",
    stage: "Contacted",
    durationRange: [60, 130],
  }),
  // 7 — Marathi, Mahabaleshwar weekend, warm
  ({ name, rep, biz }) => ({
    language: "mr",
    transcript: `Rep: नमस्कार, ${biz} मधून ${rep}. महाबळेश्वर वीकेंडसाठी विचारलं होतं?
Customer: हो, आम्ही दोघं आहोत, या शनिवारी-रविवारी जायचं होतं.
Rep: या वीकेंडला हॉटेल्स जवळजवळ फुल आहेत, पण एक व्हॅली-व्ह्यू रूम मिळू शकते.
Customer: किती पडेल? पंधरा हजारपर्यंत चालेल.
Rep: कारसह चौदा हजार पाचशे होईल.
Customer: ठीक आहे, पण मला नवऱ्याला विचारावं लागेल. शनिवारी सकाळी फोन करा.`,
    need: "Mahabaleshwar weekend for a couple, this Saturday–Sunday",
    budget: "Up to ₹15,000",
    next_step: "Call back Saturday morning to confirm the valley-view room",
    follow_up_in_days: 2,
    temperature: "warm",
    sentiment: "positive",
    doubts: ["Total cost including car?"],
    objections: ["Needs to check with husband"],
    summary: `Couple wants a Mahabaleshwar weekend this Saturday–Sunday, budget ₹15k. Offered a valley-view room with car for ₹14,500. Call back Saturday morning.`,
    suggested_message: `नमस्कार ${first(name)} ताई, ${biz} कडून. महाबळेश्वर वीकेंड (२ जण): व्हॅली-व्ह्यू रूम + कार, ₹१४,५००. या वीकेंडला फक्त काही रूम्स शिल्लक आहेत, कन्फर्म करायचं असल्यास कळवा. 🙏`,
    coaching_tip: "Scarcity was mentioned. Offer to hold the room for 2 hours with a small token amount to lock the sale.",
    stage: "Interested",
    durationRange: [100, 200],
  }),
  // 8 — Hindi, Nagpur sleeper tickets, cold
  ({ name, rep, biz }) => ({
    language: "hi",
    transcript: `Rep: नमस्ते, ${biz} से ${rep} बोल रहा हूँ।
Customer: हाँ, पुणे से नागपुर स्लीपर बस का किराया पूछना था।
Rep: स्लीपर एसी अठारह सौ है, नॉन-एसी बारह सौ।
Customer: रेड बस पर तो सोलह सौ दिख रहा है।
Rep: हमारी बस में चार्जिंग पॉइंट और कंबल मिलता है, और टाइम पर पहुँचती है।
Customer: ठीक है, देखता हूँ, बाद में बताता हूँ।`,
    need: "Pune–Nagpur sleeper bus ticket",
    budget: "~₹1,600",
    next_step: "Share bus amenities and timings; low priority",
    follow_up_in_days: 5,
    temperature: "cold",
    sentiment: "neutral",
    doubts: [],
    objections: ["Cheaper fare on aggregator apps"],
    summary: `Price enquiry for a Pune–Nagpur sleeper. Compared our ₹1,800 AC fare to ₹1,600 on an app. Not committed.`,
    suggested_message: `नमस्ते ${first(name)} जी, ${biz} से। पुणे–नागपुर एसी स्लीपर: ₹1,800, रात 9 बजे निकलती है, कंबल, चार्जिंग पॉइंट और टाइम पर पहुँचती है। सीट चाहिए तो बताइए। 🙏`,
    coaching_tip: "For price shoppers, mention the direct-booking benefit (free date change) rather than defending the price.",
    stage: "Contacted",
    durationRange: [45, 110],
  }),
  // 9 — Hinglish, Dubai, warm with passport doubt
  ({ name, rep, biz }) => ({
    language: "hinglish",
    transcript: `Rep: Hi, ${rep} from ${biz}. Dubai package ke liye call kiya tha?
Customer: Haan, February mein family ke saath jaana hai, 4 log.
Rep: 4N/5D package hai, Burj Khalifa, desert safari, Dhow cruise sab included.
Customer: Visa aap karoge? Aur mere son ka passport March mein expire ho raha hai, chalega?
Rep: Visa hum karenge. Passport ki validity 6 mahine chahiye, toh renew karwana padega.
Customer: Achha. Total kitna aayega?
Rep: Approx 1.6 lakh for 4, flights included.
Customer: Theek hai, passport ka dekh ke batata hoon.`,
    need: "Dubai 4N/5D family package for 4 in February, with visa",
    budget: "~₹1.6 lakh for 4",
    next_step: "Customer to renew son's passport; follow up next week",
    follow_up_in_days: 7,
    temperature: "warm",
    sentiment: "positive",
    doubts: ["Will a passport expiring in March work?", "Is visa handled by us?"],
    objections: ["Passport renewal pending"],
    summary: `Family of 4 wants a Dubai 4N/5D trip in February, about ₹1.6L with flights and visa. Son's passport expires in March and needs renewal first.`,
    suggested_message: `Hi ${first(name)} ji, ${biz} se. Dubai 4N/5D family package (4 pax, Feb): Burj Khalifa, desert safari, Dhow cruise, visa aur flights included, approx ₹1.6 lakh. Note: passport kam se kam 6 mahine valid hona chahiye, toh son ka passport renew karwa lijiye. Tatkal process ke liye hum help kar sakte hain.`,
    coaching_tip: "Offer help with the passport (Tatkal checklist). Removing blockers keeps the deal moving.",
    stage: "Interested",
    durationRange: [180, 300],
  }),
  // 10 — Marathi, refund complaint, negative
  ({ name, rep, biz }) => ({
    language: "mr",
    transcript: `Customer: मी मागच्या महिन्यात कोकण ट्रिप कॅन्सल केली होती, अजून रिफंड आलेला नाही.
Rep: सॉरी सर, ${rep} बोलतोय ${biz} मधून. तुमचा बुकिंग नंबर सांगाल का?
Customer: तीन वेळा फोन केला, कोणी उत्तर देत नाही. हे बरोबर नाही.
Rep: मी समजू शकतो. मी आजच अकाउंट्सशी बोलून तुम्हाला अपडेट देतो.
Customer: आज संध्याकाळपर्यंत सांगा, नाहीतर मी ऑनलाइन रिव्ह्यू लिहीन.`,
    need: "Refund for cancelled Konkan trip",
    budget: null,
    next_step: "Escalate to accounts today and update the customer by evening",
    follow_up_in_days: 0,
    temperature: "cold",
    sentiment: "negative",
    doubts: ["When will the refund arrive?"],
    objections: ["Unhappy with the delay and unanswered calls"],
    summary: `Upset customer: refund for last month's cancelled Konkan trip is still pending after 3 calls. Threatening an online review. Escalate to accounts and update by evening.`,
    suggested_message: `नमस्कार ${first(name)} जी, ${biz} कडून. उशिराबद्दल मनापासून क्षमस्व. तुमच्या कोकण ट्रिपच्या रिफंडसाठी आमच्या अकाउंट्स टीमकडे आजच पाठपुरावा केला आहे. आज संध्याकाळपर्यंत तुम्हाला नक्की अपडेट देतो. 🙏`,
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
