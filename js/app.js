
"use strict";

/* =========================================================
   MADAN 360 — MAIN MARKETPLACE
   Seven categories | Search | Location | Listing details
   ========================================================= */

/* 1. SHARED STATE AND HELPERS */

const $ = id => document.getElementById(id);

let allCategories = [];
let marketplaceListings = [];
let currentUser = null;
let currentProfile = null;
let currentDetailSource = "marketplace";
let authRequestInProgress = false;

function makeElement(tag, text = "", className = "") {
  const element = document.createElement(tag);

  if (text !== null && text !== undefined) {
    element.textContent = String(text);
  }

  if (className) element.className = className;

  return element;
}

function setStatus(message = "", isError = false) {
  const element = $("status");
  if (!element) return;

  element.textContent = message;
  element.classList.toggle("error", Boolean(isError));
}

function setAuthMessage(message = "", isError = false) {
  const element = $("authMessage");
  if (!element) return;

  element.textContent = message;
  element.classList.toggle("error", Boolean(isError));
}

function setAccountMessage(message = "", isError = false) {
  const element = $("accountMessage");
  if (!element) return;

  element.textContent = message;
  element.classList.toggle("error", Boolean(isError));
}

function setApplicationMessage(message = "", isError = false) {
  const element = $("applicationStatus");
  if (!element) return;

  element.textContent = message;
  element.classList.toggle("error", Boolean(isError));
}

function errorText(error, fallback = "Something went wrong.") {
  if (!error) return fallback;
  return error.message || fallback;
}

function showEmpty(container, message) {
  if (!container) return;

  container.replaceChildren();
  container.appendChild(
    makeElement("div", message, "empty-state")
  );
}

function formatPrice(price) {
  if (price === null || price === undefined || price === "") {
    return "";
  }

  const number = Number(price);

  return Number.isFinite(number)
    ? "₹" + number.toLocaleString("en-IN")
    : String(price);
}

function safePhone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "");
}

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function getSupabaseClient() {
  if (!window.supabaseClient) {
    throw new Error("Supabase client is not initialized.");
  }

  return window.supabaseClient;
}

/* =========================================================
   2. FINAL SEVEN CATEGORIES
   ========================================================= */

const finalCategoryNames = new Set([
  "groceries & shops",
  "food & delivery",
  "room rentals",
  "home & professional services",
  "beauty & personal care",
  "education & learning",
  "events & digital services"
]);

function normalizedCategoryName(category) {
  return normalizeText(category?.name);
}

function isFinalCategory(category) {
  return finalCategoryNames.has(
    normalizedCategoryName(category)
  );
}

function categoryIcon(categoryId) {
  const category = allCategories.find(
    item => String(item.id) === String(categoryId)
  );

  if (!category) return "🏪";

  const icons = {
    "groceries & shops": "🛒",
    "food & delivery": "🍔",
    "room rentals": "🏠",
    "home & professional services": "🔧",
    "beauty & personal care": "💇",
    "education & learning": "🎓",
    "events & digital services": "📸"
  };

  return icons[normalizedCategoryName(category)] || "✨";
}

function setButtonLoading(
  button,
  loading,
  loadingText,
  normalText
) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? loadingText : normalText;
}

/* =========================================================
   3. LOAD AND DISPLAY CATEGORIES
   ========================================================= */

async function loadCategories() {
  const container = $("categories");
  if (!container) return;

  showEmpty(container, "Loading categories…");

  try {
    const client = getSupabaseClient();

    const { data, error } = await client
      .from("categories")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;

    allCategories = (data || []).filter(isFinalCategory);

    renderCategories();
    populateProviderCategories();
    renderTrendingListings();

    if (allCategories.length !== 7) {
      console.warn(
        "Expected seven Madan 360 categories. Found:",
        allCategories.length,
        allCategories.map(category => category.name)
      );
    }
  } catch (error) {
    showEmpty(
      container,
      "Unable to load categories: " + errorText(error)
    );

    console.error("Category loading failed:", error);
  }
}

function renderCategories() {
  const container = $("categories");
  if (!container) return;

  const searchTerm = normalizeText($("search")?.value);

  container.replaceChildren();

  const filtered = allCategories.filter(category =>
    normalizeText(category.name).includes(searchTerm)
  );

  if (!filtered.length) {
    showEmpty(container, "No matching categories found.");
    return;
  }

  filtered.forEach(category => {
    const button = makeElement(
      "button",
      "",
      "category-card"
    );

    button.type = "button";
    button.setAttribute(
      "aria-label",
      "Browse " + category.name
    );

    button.appendChild(
      makeElement(
        "span",
        categoryIcon(category.id),
        "category-icon"
      )
    );

    button.appendChild(
      makeElement(
        "span",
        category.name,
        "category-name"
      )
    );

    button.appendChild(
      makeElement("span", "›", "category-arrow")
    );

    button.addEventListener("click", () => {
      openCategory(category);
    });

    container.appendChild(button);
  });
}

/* Category search */

const categorySearch = $("search");

if (categorySearch) {
  categorySearch.addEventListener("input", renderCategories);
}

/* =========================================================
   4. CATEGORY LISTINGS AND NAVIGATION
   ========================================================= */

async function openCategory(category) {
  if (!category || !isFinalCategory(category)) return;

  currentDetailSource = "category";

  $("businessDetails")?.classList.add("hidden");
  $("marketplaceTop")?.classList.add("hidden");
  $("home")?.classList.add("hidden");
  $("account")?.classList.add("hidden");
  $("categoryPage")?.classList.remove("hidden");

  const title = $("categoryTitle");
  const container = $("results");

  if (title) title.textContent = category.name;

  showEmpty(container, "Loading listings…");

  window.scrollTo({ top: 0, behavior: "smooth" });

  try {
    const client = getSupabaseClient();

    const { data, error } = await client
      .from("listings")
      .select(
        "id, title, description, price, location, status, contact_phone, category_id"
      )
      .eq("status", "active")
      .eq("category_id", category.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    renderListingCards(data || [], container, "category");
  } catch (error) {
    showEmpty(
      container,
      "Unable to load listings: " + errorText(error)
    );

    console.error("Category listings failed:", error);
  }
}

/* Back from category page */

const backButton = $("backButton");

if (backButton) {
  backButton.addEventListener("click", () => {
    $("categoryPage")?.classList.add("hidden");
    $("businessDetails")?.classList.add("hidden");
    $("marketplaceTop")?.classList.add("hidden");
    $("account")?.classList.add("hidden");
    $("home")?.classList.remove("hidden");

    currentDetailSource = "marketplace";

    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

/* =========================================================
   5. LOAD MARKETPLACE LISTINGS
   ========================================================= */

async function loadTrendingListings() {
  const container = $("trendingListings");
  if (!container) return;

  showEmpty(container, "Loading listings…");

  try {
    const client = getSupabaseClient();

    const { data, error } = await client
      .from("listings")
      .select(
        "id, title, description, price, location, status, contact_phone, category_id, created_at"
      )
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;

    marketplaceListings = data || [];

    renderTrendingListings();
  } catch (error) {
    showEmpty(
      container,
      "Unable to load listings: " + errorText(error)
    );

    console.error("Marketplace loading failed:", error);
  }
}

/* =========================================================
   6. REUSABLE LISTING CARDS
   ========================================================= */

function renderListingCards(listings, container, source) {
  if (!container) return;

  container.replaceChildren();

  if (!listings.length) {
    showEmpty(container, "No active listings found here yet.");
    return;
  }

  listings.forEach(listing => {
    const card = makeElement(
      "article",
      "",
      "listing-card"
    );

    const title = makeElement(
      "h3",
      listing.title || "Local listing"
    );

    card.appendChild(title);
const categoryName = allCategories.find(
  category =>
    String(category.id) === String(listing.category_id)
)?.name;

if (categoryName) {
  const badge = makeElement(
    "span",
    categoryIcon(listing.category_id) + " " + categoryName,
    "listing-category-badge"
  );

  card.appendChild(badge);
}
     const listingTypeLabels = {
  service: "🛠️ Service",
  product: "🛍️ Product",
  rental: "🏠 Rental"
};

const listingType = String(
  listing.listing_type || "service"
).toLowerCase();

const typeLabel = listingTypeLabels[listingType];

if (typeLabel) {
  card.appendChild(
    makeElement(
      "span",
      typeLabel,
      "listing-type-badge"
    )
  );
}
    card.appendChild(
      makeElement(
        "div",
        "📍 " + (listing.location || "Location not provided"),
        "listing-location"
      )
    );

    if (listing.description) {
      card.appendChild(
        makeElement(
          "p",
          listing.description,
          "listing-description"
        )
      );
    }

    const price = formatPrice(listing.price);

    if (price) {
      card.appendChild(
        makeElement("div", price, "listing-price")
      );
    }

    const button = makeElement(
      "button",
      "View details",
      "primary-button"
    );

    button.type = "button";

    button.addEventListener("click", () => {
      openBusinessDetails(listing, source);
    });

    card.appendChild(button);
    container.appendChild(card);
  });
}

/* =========================================================
   7. SMART MARKETPLACE SEARCH AND LOCATION FILTER
   ========================================================= */

function renderTrendingListings() {
  const container = $("trendingListings");
  if (!container) return;

  const searchTerm = normalizeText($("marketSearch")?.value);
  const location = normalizeText($("locationSelect")?.value);

  const searchWords = searchTerm
    .split(/\s+/)
    .filter(Boolean);

  const categoryNames = new Map(
    allCategories.map(category => [
      String(category.id),
      normalizeText(category.name)
    ])
  );

  const knownLocations = [
    "shopian",
    "pulwama",
    "srinagar",
    "anantnag",
    "kulgam",
    "budgam",
    "baramulla",
    "bandipora",
    "ganderbal",
    "kupwara",
    "handwara",
    "awantipora",
    "pampore",
    "sopore",
    "udhampur",
    "jammu",
    "kashmir"
  ];

  const filtered = marketplaceListings.filter(listing => {
    const listingLocation = normalizeText(listing.location);

    const searchableText = normalizeText([
      listing.title,
      listing.description,
      listing.location,
      categoryNames.get(String(listing.category_id)),
      listing.price
    ].filter(value =>
      value !== null &&
      value !== undefined &&
      value !== ""
    ).join(" "));

    // All words must match somewhere in the listing.
    const matchesSearch = searchWords.every(word =>
      searchableText.includes(word)
    );

    let matchesLocation = true;

    if (location === "other") {
      matchesLocation = !knownLocations.some(place =>
        listingLocation.includes(place)
      );
    } else if (location) {
      matchesLocation = listingLocation.includes(location);
    }

    return matchesSearch && matchesLocation;
  });

  renderListingCards(
    filtered,
    container,
    "marketplace"
  );
}

/* Marketplace search input */

const marketSearch = $("marketSearch");

if (marketSearch) {
  marketSearch.addEventListener(
    "input",
    renderTrendingListings
  );
}

/* Location filter */

const locationSelect = $("locationSelect");

if (locationSelect) {
  locationSelect.addEventListener(
    "change",
    renderTrendingListings
  );
}

/* Hero search */

const heroSearchForm = $("heroSearchForm");

if (heroSearchForm) {
  heroSearchForm.addEventListener("submit", event => {
    event.preventDefault();

    $("businessDetails")?.classList.add("hidden");
    $("categoryPage")?.classList.add("hidden");
    $("home")?.classList.add("hidden");
    $("account")?.classList.add("hidden");
    $("marketplaceTop")?.classList.remove("hidden");

    currentDetailSource = "marketplace";

    renderTrendingListings();

    $("marketplaceTop")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });
}

/* =========================================================
   8. LISTING DETAILS AND PHONE CALLS
   ========================================================= */

function openBusinessDetails(
  listing,
  source = "marketplace"
) {
  if (!listing) return;

  currentDetailSource = source;

  const icon = $("businessDetailIcon");
  const title = $("businessDetailTitle");
  const location = $("businessDetailLocation");
  const priceElement = $("businessDetailPrice");
  const description = $("businessDetailDescription");
  const callButton = $("businessCallButton");
  const noPhoneButton = $("businessNoPhone");

  if (icon) {
    icon.textContent = categoryIcon(listing.category_id);
  }

  if (title) {
    title.textContent = listing.title || "Local listing";
  }

  if (location) {
    location.textContent =
      "📍 " + (listing.location || "Location not provided");
  }

  const price = formatPrice(listing.price);

  if (priceElement) {
    priceElement.textContent = price;
    priceElement.classList.toggle("hidden", !price);
  }

  if (description) {
    description.textContent =
      listing.description ||
      "No description has been provided.";
  }

  const phone = safePhone(listing.contact_phone);

  if (phone) {
    if (callButton) {
      callButton.href = "tel:" + phone;
      callButton.classList.remove("hidden");
      callButton.setAttribute(
        "aria-label",
        "Call this listing's provider"
      );
    }

    if (noPhoneButton) {
      noPhoneButton.classList.add("hidden");
    }
  } else {
    if (callButton) {
      callButton.removeAttribute("href");
      callButton.classList.add("hidden");
    }

    if (noPhoneButton) {
      noPhoneButton.classList.remove("hidden");
    }
  }

  $("marketplaceTop")?.classList.add("hidden");
  $("home")?.classList.add("hidden");
  $("categoryPage")?.classList.add("hidden");
  $("account")?.classList.add("hidden");
  $("businessDetails")?.classList.remove("hidden");

  setStatus("");

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function closeBusinessDetails() {
  $("businessDetails")?.classList.add("hidden");

  if (currentDetailSource === "category") {
    $("marketplaceTop")?.classList.add("hidden");
    $("home")?.classList.add("hidden");
    $("account")?.classList.add("hidden");
    $("categoryPage")?.classList.remove("hidden");
  } else {
    $("marketplaceTop")?.classList.remove("hidden");
    $("home")?.classList.add("hidden");
    $("account")?.classList.add("hidden");
    $("categoryPage")?.classList.add("hidden");
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

const backToListings = $("backToListings");

if (backToListings) {
  backToListings.addEventListener(
    "click",
    closeBusinessDetails
  );
}

/* =========================================================
   9. PROVIDER CATEGORY DROPDOWN
   ========================================================= */

function populateProviderCategories() {
  const select = $("providerCategory");
  if (!select) return;

  const previousValue = select.value;

  select.replaceChildren(
    new Option("Select a category", "")
  );

  allCategories.forEach(category => {
    select.appendChild(
      new Option(
        category.name,
        String(category.id)
      )
    );
  });

  if (
    previousValue &&
    allCategories.some(
      category => String(category.id) === previousValue
    )
  ) {
    select.value = previousValue;
  }
}

function loadProviderCategories() {
  populateProviderCategories();
}

/* =========================================================
   10. INITIALIZE MARKETPLACE
   ========================================================= */

function startMarketplace() {
  loadCategories();
  loadTrendingListings();
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    startMarketplace,
    { once: true }
  );
} else {
  startMarketplace();
}

/* =========================================================
   11. MAIN BOTTOM NAVIGATION
   ========================================================= */

document
  .querySelectorAll(".bottom-nav button[data-target]")
  .forEach(button => {
    button.addEventListener("click", function () {
      const targetId = this.dataset.target;

      const marketplace = $("marketplaceTop");
      const categories = $("home");
      const account = $("account");
      const categoryPage = $("categoryPage");
      const details = $("businessDetails");

      // Close any secondary view.
      categoryPage?.classList.add("hidden");
      details?.classList.add("hidden");

      // Display only the selected main section.
      marketplace?.classList.toggle(
        "hidden",
        targetId !== "marketplaceTop"
      );

      categories?.classList.toggle(
        "hidden",
        targetId !== "home"
      );

      account?.classList.toggle(
        "hidden",
        targetId !== "account"
      );

      currentDetailSource = "marketplace";

      // Update navigation selection.
      document
        .querySelectorAll(".bottom-nav button[data-target]")
        .forEach(navButton => {
          navButton.classList.toggle(
            "active",
            navButton === this
          );
        });

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    });
  });
