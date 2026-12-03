import { firebaseConfig } from "./firebase-config.js";

const API_KEY = firebaseConfig.apiKey;
const PROJECT_ID = firebaseConfig.projectId;

const loginSection = document.getElementById("login-section");
const callSection = document.getElementById("call-section");
const status = document.getElementById("status");

const loginBtn = document.getElementById("login-btn");
const callBtn = document.getElementById("call-btn");
const logoutBtn = document.getElementById("logout-btn");

function showStatus(message, error = false) {
    status.textContent = message;
    status.style.color = error ? "#dc2626" : "#16a34a";
}

function showLogin() {
    loginSection.hidden = false;
    callSection.hidden = true;
}

function showCall() {
    loginSection.hidden = true;
    callSection.hidden = false;
}

async function getToken() {
    const { session } = await chrome.storage.local.get("session");

    if (!session) {
        throw new Error("Please sign in first.");
    }

    if (Date.now() < session.expiresAt - 60000) {
        return session.idToken;
    }

    const response = await fetch(
        `https://securetoken.googleapis.com/v1/token?key=${API_KEY}`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                grant_type: "refresh_token",
                refresh_token: session.refreshToken
            })
        }
    );

    const data = await response.json();

    if (!response.ok) {
        await chrome.storage.local.remove("session");
        showLogin();
        throw new Error("Session expired. Please sign in again.");
    }

    session.idToken = data.id_token;
    session.refreshToken = data.refresh_token;
    session.expiresAt = Date.now() + Number(data.expires_in) * 1000;

    await chrome.storage.local.set({ session });

    return session.idToken;
}

loginBtn.addEventListener("click", async () => {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
        showStatus("Enter your email and password.", true);
        return;
    }

    loginBtn.disabled = true;
    showStatus("Signing in...");

    try {
        const response = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email,
                    password,
                    returnSecureToken: true
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error?.message || "Login failed.");
        }

        await chrome.storage.local.setAccessLevel({
            accessLevel: "TRUSTED_CONTEXTS"
        });

        await chrome.storage.local.set({
            session: {
                idToken: data.idToken,
                refreshToken: data.refreshToken,
                uid: data.localId,
                expiresAt: Date.now() + Number(data.expiresIn) * 1000
            }
        });

        document.getElementById("password").value = "";

        showCall();
        showStatus("Login successful!");

    } catch (error) {
        showStatus(error.message, true);
    } finally {
        loginBtn.disabled = false;
    }
});

callBtn.addEventListener("click", async () => {
    let phone = document.getElementById("phone-number").value.trim();

    phone = phone.replace(/[\s()-]/g, "");

    if (/^[6-9]\d{9}$/.test(phone)) {
        phone = "+91" + phone;
    }

    if (!/^\+?[1-9]\d{7,14}$/.test(phone)) {
        showStatus("Enter a valid phone number.", true);
        return;
    }

    callBtn.disabled = true;
    showStatus("Sending request...");

    try {
        const token = await getToken();

        const response = await fetch(
            `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/call_requests`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    fields: {
                        phoneNumber: {
                            stringValue: phone
                        },
                        status: {
                            stringValue: "pending"
                        },
                        createdAt: {
                            timestampValue: new Date().toISOString()
                        },
                        source: {
                            stringValue: "chrome"
                        }
                    }
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error?.message || "Request failed.");
        }

        showStatus("Call request sent to Firebase!");
        document.getElementById("phone-number").value = "";

    } catch (error) {
        showStatus(error.message, true);
    } finally {
        callBtn.disabled = false;
    }
});

logoutBtn.addEventListener("click", async () => {
    await chrome.storage.local.remove("session");
    showLogin();
    showStatus("Logged out successfully.");
});

async function initialize() {
    try {
        await chrome.storage.local.setAccessLevel({
            accessLevel: "TRUSTED_CONTEXTS"
        });

        const { session } = await chrome.storage.local.get("session");

        if (session) {
            await getToken();
            showCall();
        } else {
            showLogin();
        }
    } catch (error) {
        showLogin();
        showStatus(error.message, true);
    }
}

initialize();