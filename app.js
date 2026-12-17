// app.js
import {
  auth,
  db,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "./firebase-config.js";

// 1. Mobile Menu Toggle
const mobileBtn = document.getElementById("mobile-menu-btn");
const mobileMenu = document.getElementById("mobile-menu");
if (mobileBtn && mobileMenu) {
  mobileBtn.addEventListener("click", () => {
    mobileMenu.classList.toggle("hidden");
  });
}

// 2. Auth State Listener (Updates Navbar & Review Gate across all pages)
const navAuthContainer = document.getElementById("nav-auth-container");
const reviewAuthNotice = document.getElementById("review-auth-notice");
const reviewForm = document.getElementById("review-form");

onAuthStateChanged(auth, (user) => {
  if (navAuthContainer) {
    if (user) {
      const displayName = user.displayName || user.email.split("@")[0];
      navAuthContainer.innerHTML = `
        <span class="text-sm font-medium text-amber-900">Hi, ${escapeHTML(displayName)}</span>
        <button id="logout-btn" class="bg-amber-800 hover:bg-amber-900 text-white text-sm font-semibold px-4 py-2 rounded-full transition">
          Logout
        </button>
      `;
      document.getElementById("logout-btn")?.addEventListener("click", async () => {
        await signOut(auth);
        window.location.href = "index.html";
      });
    } else {
      navAuthContainer.innerHTML = `
        <a href="login.html" class="bg-amber-700 hover:bg-amber-800 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow transition">
          Member Login
        </a>
      `;
    }
  }

  // Toggle review form visibility on reviews.html
  if (reviewForm && reviewAuthNotice) {
    if (user) {
      reviewForm.classList.remove("hidden");
      reviewAuthNotice.classList.add("hidden");
    } else {
      reviewForm.classList.add("hidden");
      reviewAuthNotice.classList.remove("hidden");
    }
  }
});

// 3. Login & Signup Form Logic (login.html)
const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const authFeedback = document.getElementById("auth-feedback");

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    showFeedback("Signing in...", "text-amber-700");

    try {
      await signInWithEmailAndPassword(auth, email, password);
      showFeedback("Welcome back to Trex Bakery! Redirecting...", "text-green-700");
      setTimeout(() => (window.location.href = "reviews.html"), 1000);
    } catch (err) {
      showFeedback(err.message, "text-red-600");
    }
  });
}

if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    showFeedback("Creating your account...", "text-amber-700");

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      showFeedback("Account created! Redirecting...", "text-green-700");
      setTimeout(() => (window.location.href = "reviews.html"), 1000);
    } catch (err) {
      showFeedback(err.message, "text-red-600");
    }
  });
}

function showFeedback(msg, colorClass) {
  if (!authFeedback) return;
  authFeedback.textContent = msg;
  authFeedback.className = `mt-4 text-sm font-medium ${colorClass}`;
}

// 4. Customer Reviews Firestore Integration (reviews.html)
const reviewsList = document.getElementById("reviews-list");

if (reviewsList) {
  const q = query(collection(db, "reviews"), orderBy("createdAt", "desc"));
  onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        reviewsList.innerHTML = `<p class="text-stone-500 italic">No customer reviews yet. Be the first to review Trex Bakery!</p>`;
        return;
      }
      reviewsList.innerHTML = "";
      snapshot.forEach((doc) => {
        const data = doc.data();
        const stars = "★".repeat(data.rating) + "☆".repeat(5 - data.rating);
        const dateStr = data.createdAt?.toDate
          ? data.createdAt.toDate().toLocaleDateString()
          : "Just now";

        const card = document.createElement("article");
        card.className = "bg-white p-6 rounded-2xl shadow-sm border border-amber-100";
        card.innerHTML = `
          <div class="flex items-center justify-between mb-2">
            <h3 class="font-bold text-stone-900">${escapeHTML(data.author || "Verified Customer")}</h3>
            <span class="text-xs text-stone-400">${dateStr}</span>
          </div>
          <div class="text-amber-500 text-lg tracking-wider mb-2" aria-label="${data.rating} out of 5 stars">${stars}</div>
          <p class="text-stone-600 leading-relaxed">${escapeHTML(data.comment)}</p>
        `;
        reviewsList.appendChild(card);
      });
    },
    (error) => {
      console.warn("Firestore not configured yet:", error.message);
    }
  );
}

if (reviewForm) {
  reviewForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    const rating = parseInt(document.getElementById("review-rating").value, 10);
    const comment = document.getElementById("review-comment").value.trim();
    if (!comment) return;

    try {
      await addDoc(collection(db, "reviews"), {
        uid: user.uid,
        author: user.displayName || user.email.split("@")[0],
        rating,
        comment,
        createdAt: serverTimestamp()
      });
      reviewForm.reset();
    } catch (err) {
      alert("Error submitting review: " + err.message);
    }
  });
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}