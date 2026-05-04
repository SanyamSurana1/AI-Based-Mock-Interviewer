// script.js

// DOM Elements
const themeToggleBtn = document.getElementById('theme-toggle');
const body = document.body;
const roleSelect = document.getElementById('role-select');
const startBtn = document.getElementById('start-btn');
const chatContainer = document.getElementById('chat-container');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const themeIcon = themeToggleBtn.querySelector('i');

// State Variables
let chatHistory = [];
let currentRole = "";
let isInterviewActive = false;

// Theme Toggle Logic
themeToggleBtn.addEventListener('click', () => {
    if (body.classList.contains('dark-mode')) {
        body.classList.remove('dark-mode');
        body.classList.add('light-mode');
        themeIcon.classList.remove('fa-moon');
        themeIcon.classList.add('fa-sun');
    } else {
        body.classList.remove('light-mode');
        body.classList.add('dark-mode');
        themeIcon.classList.remove('fa-sun');
        themeIcon.classList.add('fa-moon');
    }
});

// Auto-resize textarea
userInput.addEventListener('input', function() {
    this.style.height = '50px';
    this.style.height = (this.scrollHeight) + 'px';
});

// Start Interview Logic
startBtn.addEventListener('click', () => {
    currentRole = roleSelect.value;
    isInterviewActive = true;
    
    // Enable inputs
    userInput.disabled = false;
    sendBtn.disabled = false;
    startBtn.innerText = "Restart Interview";

    // Clear Chat
    chatContainer.innerHTML = '';
    chatHistory = []; // Reset Gemini context

    // Initial System Instructions for Gemini
    const systemInstruction = `You are a strict but fair Senior Expert/Professor conducting a scenario-based technical interview for a ${currentRole}. 
    Rules:
    1. DO NOT give the user a list of questions. Ask ONE complex scenario-based question at a time.
    2. Wait for the user to answer, "think out loud", and solve it.
    3. Evaluate their answer briefly, then either ask a follow-up question digging deeper into their logic, or move to a new scenario.
    4. If the role is Software Developer, provide code snippets with bugs or architectural problems and ask them to fix it.
    5. If applicable to the scenario (especially for doctors, devs, masscom), use Markdown image syntax with valid, generic placeholder URLs (like Unsplash or dummyimage) to provide a "visual scenario" (e.g. "Examine this chart/X-ray/UI draft...").
    6. Ensure the tone is professional and realistic to a high-pressure viva/interview.
    7. Format your responses beautifully using Markdown.
    
    Start the interview now by introducing yourself briefly and giving the very first scenario challenge.`;

    addMessage(`Starting scenario-based interview for: **${currentRole}**...`, 'system');
    
    // Send initial prompt to kick off the conversation
    fetchGeminiResponse(systemInstruction, true);
});

// Handle Sending Messages
sendBtn.addEventListener('click', sendMessage);
userInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

function sendMessage() {
    const text = userInput.value.trim();
    if (!text || !isInterviewActive) return;

    // Add user message to UI
    addMessage(text, 'user');
    
    // Add to history
    chatHistory.push({
        role: "user",
        parts: [{ text: text }]
    });

    userInput.value = '';
    userInput.style.height = '50px';

    // Fetch AI response
    fetchGeminiResponse(text, false);
}

// UI Function to add messages
function addMessage(text, sender) {
    const div = document.createElement('div');
    div.classList.add('message');
    
    if (sender === 'system') {
        div.classList.add('system-msg');
        div.innerHTML = marked.parse(text); // Use marked to render bold/italics in system msg
    } else if (sender === 'user') {
        div.classList.add('user-msg');
        div.innerText = text; // Plain text for user to prevent injection
    } else if (sender === 'bot') {
        div.classList.add('bot-msg');
        div.innerHTML = marked.parse(text); // Render markdown (code blocks, images, bold)
    }

    chatContainer.appendChild(div);
    chatContainer.scrollTop = chatContainer.scrollHeight; // Auto-scroll to bottom
}

// API Call to Gemini
async function fetchGeminiResponse(prompt, isSystemInit) {
    if (!GEMINI_API_KEY || GEMINI_API_KEY === "YOUR_GEMINI_API_KEY_HERE") {
        addMessage("⚠️ Error: Gemini API Key is missing. Please add it to config.js", 'system');
        return;
    }

    // Show loading state
    const loadingId = 'loading-' + Date.now();
    const loadingDiv = document.createElement('div');
    loadingDiv.classList.add('message', 'bot-msg');
    loadingDiv.id = loadingId;
    loadingDiv.innerHTML = '<i class="fa-solid fa-ellipsis fa-fade"></i> Interviewer is typing...';
    chatContainer.appendChild(loadingDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;

    // Build payload structure. If it's the init, we pass it as the first user prompt.
    let payloadContext = [];
    
    if (isSystemInit) {
        payloadContext = [{ role: "user", parts: [{ text: prompt }] }];
    } else {
        payloadContext = [...chatHistory];
    }

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: payloadContext })
        });

        const data = await response.json();
        
        // Remove loading indicator
        document.getElementById(loadingId).remove();

        if (data.error) {
            addMessage(`API Error: ${data.error.message}`, 'system');
            return;
        }

        const botText = data.candidates[0].content.parts[0].text;
        
        // Add to UI
        addMessage(botText, 'bot');

        // Update history context
        if (isSystemInit) {
            chatHistory.push({ role: "user", parts: [{ text: prompt }] });
        }
        chatHistory.push({ role: "model", parts: [{ text: botText }] });

    } catch (error) {
        document.getElementById(loadingId).remove();
        addMessage("Connection error. Please try again.", 'system');
        console.error(error);
    }
}