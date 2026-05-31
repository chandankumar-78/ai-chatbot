// MindGlow Empathetic Chatbot Engine & AI Suggestion Synthesis

const PHQ9_QUESTIONS = [
  "Little interest or pleasure in doing things.",
  "Feeling down, depressed, or hopeless.",
  "Trouble falling or staying asleep, or sleeping too much.",
  "Feeling tired or having little energy.",
  "Poor appetite or overeating.",
  "Feeling bad about yourself — or that you are a failure or have let yourself or your family down.",
  "Trouble concentrating on things, such as reading the newspaper or watching television.",
  "Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual.",
  "Thoughts that you would be better off dead or of hurting yourself in some way."
];

const PHQ9_OPTIONS = [
  { text: "Not at all", value: 0 },
  { text: "Several days", value: 1 },
  { text: "More than half the days", value: 2 },
  { text: "Nearly every day", value: 3 }
];

const SEVERITY_LEVELS = [
  { min: 0, max: 4, level: "Minimal / None", class: "severity-minimal", description: "You are experiencing minimal or no symptoms of depression. Continue practicing good self-care and staying connected." },
  { min: 5, max: 9, level: "Mild Depression", class: "severity-mild", description: "You are experiencing mild depressive symptoms. Gentle wellness activities and talking to a supportive friend can be very helpful." },
  { min: 10, max: 14, level: "Moderate Depression", class: "severity-moderate", description: "You are experiencing moderate depressive symptoms. It may be helpful to consult with a mental health professional, counselor, or doctor to discuss coping strategies." },
  { min: 15, max: 19, level: "Moderately Severe Depression", class: "severity-severe", description: "You are experiencing moderately severe depressive symptoms. We highly recommend reaching out to a therapist, psychiatrist, or medical professional for support." },
  { min: 20, max: 27, level: "Severe Depression", class: "severity-extreme", description: "You are experiencing severe depressive symptoms. Please reach out to professional mental health resources, a doctor, or a crisis line immediately. You do not have to carry this alone." }
];

/**
 * Get severity details from a PHQ-9 score
 */
function getSeverity(score) {
  return SEVERITY_LEVELS.find(range => score >= range.min && score <= range.max) || SEVERITY_LEVELS[0];
}

/**
 * AI Suggestion Engine: synthesizes mood severity, current weather, and user preferences into tailored advice.
 */
function generateAISuggestions(score, weather, preferences) {
  const severity = getSeverity(score);
  const comfortFood = preferences.comfortFood || "a hot cup of herbal tea";
  const indoorHobby = preferences.indoorHobby || "reading a comforting book";
  const outdoorActivity = preferences.outdoorActivity || "taking a peaceful nature walk";
  
  const weatherCategory = weather ? weather.category : "Cloudy";
  const weatherLabel = weather ? weather.condition.toLowerCase() : "calm skies";

  let activitySuggestion = "";
  let environmentalAdvice = "";
  let empathyText = "";

  // 1. Empathetic text based on severity
  if (score <= 4) {
    empathyText = "You seem to be in a balanced space. Today is a great day to maintain your energy, cultivate mindfulness, and share positivity.";
  } else if (score <= 9) {
    empathyText = "It is normal to feel a bit drained or out of sorts. Giving yourself space and doing low-pressure activities is key today.";
  } else if (score <= 14) {
    empathyText = "You are carrying a heavy weight today. Please be incredibly gentle with yourself. You don't have to be highly productive; just getting through the day is a success.";
  } else {
    empathyText = "Please know that your pain is valid, and you deserve gentle, compassionate support. Today, prioritize absolute comfort, safety, and rest. Do not hesitate to lean on professionals.";
  }

  // 2. Weather + Preference Synthesis
  if (weatherCategory === "Sunny") {
    environmentalAdvice = `Outside, it's a beautiful, ${weatherLabel} day. Getting some natural light for just 10-15 minutes can naturally stimulate serotonin.`;
    
    if (score <= 9) {
      activitySuggestion = `I highly recommend taking a break to enjoy your favorite outdoor activity: ${outdoorActivity}. Pair it with a fresh bottle of water or a light snack!`;
    } else {
      activitySuggestion = `Since energy might be lower, just sitting near a window with sunlight, or sitting on a bench outside for a few minutes doing absolutely nothing, can be very healing. Try wrapping up with ${comfortFood} when you come back inside.`;
    }
  } 
  else if (weatherCategory === "Rainy" || weatherCategory === "Stormy" || weatherCategory === "Drizzling") {
    environmentalAdvice = `It's currently ${weatherLabel} outside—a perfect natural cue to turn inward, slow down, and create a cozy sanctuary.`;
    
    if (score <= 14) {
      activitySuggestion = `Indoors, let's cultivate a peaceful environment. Indulging in your indoor hobby—${indoorHobby}—with absolutely no expectations is a wonderful choice. You might also treat yourself to some warm, soothing ${comfortFood} to bring physical comfort.`;
    } else {
      activitySuggestion = `With energy feeling very low, let's keep it extremely simple. Try putting on comfortable clothing, listening to soft rain sounds or ambient music, and preparing some warm ${comfortFood}. Give yourself permission to rest.`;
    }
  } 
  else if (weatherCategory === "Snowy") {
    environmentalAdvice = `It's a crisp, snowy day outside. The world is quiet and still.`;
    
    activitySuggestion = `Enjoying the quiet view from inside with a warm bowl/cup of ${comfortFood} is perfect. If you have the energy, spending a little time on ${indoorHobby} can be highly grounding. Keep your space warm and well-lit to support your mood.`;
  }
  else { // Cloudy or Foggy
    environmentalAdvice = `The weather is quiet and ${weatherLabel} today. Grey skies can sometimes make us feel a bit sluggish.`;
    
    if (score <= 9) {
      activitySuggestion = `Try to introduce some vibrant lighting in your room to offset the overcast sky. A short, gentle bout of ${outdoorActivity} can help clear your mind. Alternatively, cozying up inside with ${indoorHobby} is a great way to pass the afternoon.`;
    } else {
      activitySuggestion = `Allow yourself to move at a slow pace. You might enjoy some gentle, static stretching indoors while listening to a calm podcast. Treat yourself to ${comfortFood} to soothe your body.`;
    }
  }

  return {
    empathyText: empathyText,
    environmentalAdvice: environmentalAdvice,
    activitySuggestion: activitySuggestion,
    isSevere: score >= 15
  };
}

class ChatbotSession {
  constructor(userName, onMessageCallback, onQuickRepliesCallback, onCompleteCallback) {
    this.userName = userName;
    this.onMessage = onMessageCallback;
    this.onQuickReplies = onQuickRepliesCallback;
    this.onComplete = onCompleteCallback;
    
    this.currentStep = 0; // -1: Intro, 0-8: PHQ-9 Questions, 9: Complete
    this.answers = [];
  }

  start() {
    this.currentStep = -1;
    this.onMessage("bot", `Hello **${this.userName}**, I am **Aura**, your empathetic mental wellness companion. 💜<br><br>I'm here to offer a safe, completely private space to check in on how you've been feeling. We will go through a gentle, clinically recognized 9-question assessment (PHQ-9) to check your depression levels and curate personalized suggestions.`);
    
    setTimeout(() => {
      this.onMessage("bot", "Over the last **2 weeks**, how often have you been bothered by any of the problems we are about to discuss?<br><br>Let's take them one by one. Press any reply below to start.");
      this.onQuickReplies([
        { text: "Let's Begin ➔", value: "begin" }
      ]);
    }, 1500);
  }

  handleUserResponse(text, value) {
    // If we're at intro step
    if (this.currentStep === -1) {
      if (value === "begin" || text.toLowerCase().includes("begin") || text.toLowerCase().includes("start")) {
        this.currentStep = 0;
        this.askQuestion();
      } else {
        this.onMessage("bot", "Whenever you're ready, click 'Let's Begin' below so we can start the check-in.");
        this.onQuickReplies([{ text: "Let's Begin ➔", value: "begin" }]);
      }
      return;
    }

    // If assessment is already complete
    if (this.currentStep >= PHQ9_QUESTIONS.length) {
      this.onMessage("bot", "Our mental health check-in is complete! You can view your detailed scores, weather analytics, and customized suggestions on your private dashboard. If you'd like to do another check-in, click the 'New Assessment' button in the chat header.");
      return;
    }

    // Save answer
    const numVal = parseInt(value);
    if (isNaN(numVal) || numVal < 0 || numVal > 3) {
      this.onMessage("bot", "Please select one of the available options below so that we can accurately assess your score.");
      this.onQuickReplies(PHQ9_OPTIONS);
      return;
    }

    this.answers.push(numVal);
    
    // Move to next step
    this.currentStep++;

    if (this.currentStep < PHQ9_QUESTIONS.length) {
      // Gentle conversational transition to make it feel close/empathetic
      const transitions = [
        "Thank you for sharing that with me. Let's look at the next one:",
        "I hear you. Moving forward:",
        "Acknowledged. Thank you for your openness. How about this:",
        "I understand. Let's continue:",
        "Doing great, we're halfway through. Next question:",
        "Thank you. Your honesty is very important. Next:",
        "Got it. We have just a few more left:",
        "Almost done. Let's look at the ninth question:"
      ];
      const transitionText = transitions[this.currentStep - 1] || "Next question:";

      this.onMessage("bot", transitionText);
      setTimeout(() => {
        this.askQuestion();
      }, 800);
    } else {
      // Complete!
      this.onMessage("bot", "Thank you so much for completing this check-in. I am processing your responses securely in your local browser...");
      
      const totalScore = this.answers.reduce((a, b) => a + b, 0);
      const severity = getSeverity(totalScore);

      setTimeout(() => {
        this.onMessage("bot", `Check-in complete! Your total wellness score is **${totalScore} / 27**, indicating **${severity.level}**.`);
        this.onMessage("bot", "I have unlocked your fully secure, encrypted **Wellness Dashboard** below. There, you will find your detailed diagnostic scale, real-time weather integration, and my personalized suggestions based on your weather conditions and likes. Stay safe and gentle with yourself!");
        this.onComplete(totalScore, this.answers);
      }, 1500);
    }
  }

  askQuestion() {
    const qText = PHQ9_QUESTIONS[this.currentStep];
    this.onMessage("bot", `<strong>Question ${this.currentStep + 1} of 9:</strong><br><br>${qText}`);
    this.onQuickReplies(PHQ9_OPTIONS);
  }
}
