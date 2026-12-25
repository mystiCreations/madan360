
"use strict";

/* =========================================================
   MADAN 360 — MAIN MARKETPLACE
   Seven-category configuration
   ========================================================= */

/* HELPERS */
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

/* =========================================================
   FINAL SEVEN CATEGORIES
   ========================================================= */

const retiredCategoryNames = new Set([
  "rides",
  "transport & travel",
  "health & wellness",
  "shopping & retail",
  "food & tiffin",
  "delivery services",
  "property & rentals",
  "rooms & accommodation",
  "rooms & hostels",
  "repairs & maintenance",
  "professional services",
  "books & shops",
  "food & restaurants",
  "education & tutoring",
  "software & digital services",
  "events & photography",
  "groceries",
  "home services"
]);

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
  return String(category?.name || "")
    .trim()
    .toLowerCase();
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
   LOAD CATEGORIES FROM SUPABASE
   ========================================================= */

async function loadCategories() {
  const container = $("categories");

  if (!container) return;

  showEmpty(container, "Loading categories…");

  try {
    if (!window.supabaseClient) {
      throw new Error("Supabase client is not initialized.");
    }

    const { data, error } = await supabaseClient
      .from("categories")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;

    /*
     * Only show the seven approved category names.
     * The database remains the source of category IDs.
     */
    allCategories = (data || []).filter(isFinalCategory);

    renderCategories();
    populateProviderCategories();

    if (allCategories.length !== 7) {
      console.warn(
        "Madan 360 expected seven categories but found:",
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

  const searchInput = $("search");

  const searchTerm = searchInput
    ? searchInput.value.trim().toLowerCase()
    : "";

  container.replaceChildren();

  const filtered = allCategories.filter(category =>
    String(category.name || "")
      .toLowerCase()
      .includes(searchTerm)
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

/* CATEGORY SEARCH */
const categorySearch = $("search");

if (categorySearch) {
  categorySearch.addEventListener("input", renderCategories);
}

/* =========================================================
   OPEN A CATEGORY
   ========================================================= */

async function openCategory(category) {
  if (!category || !isFinalCategory(category)) return;

  closeBusinessDetails();

  const home = $("home");
  const categoryPage = $("categoryPage");
  const title = $("categoryTitle");
  const container = $("results");

  if (home) home.classList.add("hidden");
  if (categoryPage) categoryPage.classList.remove("hidden");

  if (title) {
    title.textContent = category.name;
  }

  showEmpty(container, "Loading services…");

  try {
    const { data, error } = await supabaseClient
      .from("listings")
      .select(
        "id, title, description, price, location, status, contact_phone, category_id"
      )
      .eq("status", "active")
      .eq("category_id", category.id)
      .order("id", { ascending: false });

    if (error) throw error;

    renderListingCards(data || [], container, "category");
  } catch (error) {
    showEmpty(
      container,
      "Unable to load services: " + errorText(error)
    );

    console.error("Category listings failed:", error);
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

/* CATEGORY BACK BUTTON */
const backButton = $("backButton");

if (backButton) {
  backButton.addEventListener("click", () => {
    $("categoryPage")?.classList.add("hidden");
    $("home")?.classList.remove("hidden");

    const home = $("home");

    if (home) {
      window.scrollTo({
        top: home.offsetTop - 80,
        behavior: "smooth"
      });
    }
  });
}

/* =========================================================
   MARKETPLACE LISTINGS
   ========================================================= */

async function loadTrendingListings() {
  const container = $("trendingListings");

  if (!container) return;

  showEmpty(container, "Loading listings…");

  try {
    if (!window.supabaseClient) {
      throw new Error("Supabase client is not initialized.");
    }

    const { data, error } = await supabaseClient
      .from("listings")
      .select(
        "id, title, description, price, location, status, contact_phone, category_id"
      )
      .eq("status", "active")
      .order("id", { ascending: false })
      .limit(50);

    if (error) throw error;

    marketplaceListings = data || [];

    renderTrendingListings();
  } catch (error) {
    showEmpty(
      container,
      "Unable to load listings: " +
      errorText(error) +
      ". Check the listings table and its read permissions."
    );

    console.error("Marketplace loading failed:", error);
  }
}

/* =========================================================
   LISTING CARDS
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

    card.appendChild(
      makeElement(
        "h3",
        listing.title || "Local service"
      )
    );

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
   MARKETPLACE SEARCH AND LOCATION FILTER
   ========================================================= */

function renderTrendingListings() {
  const container = $("trendingListings");
  if (!container) return;

  const searchInput = $("marketSearch");
  const locationInput = $("locationSelect");

  const searchTerm = searchInput
    ? searchInput.value.trim().toLowerCase()
    : "";

  const location = locationInput
    ? locationInput.value.trim().toLowerCase()
    : "";

  const filtered = marketplaceListings.filter(listing => {
    const text = [
      listing.title,
      listing.description,
      listing.location
    ].join(" ").toLowerCase();

    const matchesSearch =
      !searchTerm || text.includes(searchTerm);

    const listingLocation =
      String(listing.location || "").toLowerCase();

    let matchesLocation = true;

    if (location === "other") {
      const knownLocations = [
        "shopian",
        "pulwama",
        "srinagar",
        "anantnag",
        "kulgam",
        "budgam",
        "baramulla"
      ];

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

const marketSearch = $("marketSearch");

if (marketSearch) {
  marketSearch.addEventListener(
    "input",
    renderTrendingListings
  );
}

const locationSelect = $("locationSelect");

if (locationSelect) {
  locationSelect.addEventListener(
    "change",
    renderTrendingListings
  );
}

/* HERO SEARCH */
const heroSearchForm = $("heroSearchForm");

if (heroSearchForm) {
  heroSearchForm.addEventListener("submit", event => {
    event.preventDefault();

    closeBusinessDetails();

    const marketplaceTop = $("marketplaceTop");

    if (marketplaceTop) {
      marketplaceTop.scrollIntoView({
        behavior: "smooth"
      });
    }

    renderTrendingListings();
  });
}

/* =========================================================
   BUSINESS DETAILS AND CALL BUTTON
   ========================================================= */


function openBusinessDetails(
  listing,
  source = "marketplace"
) {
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
    title.textContent = listing.title || "Local service";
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
      callButton.setAttribute("aria-label", "Call this service provider");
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
  $("businessDetails")?.classList.remove("hidden");

  setStatus("");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}


function closeBusinessDetails() {
  $("businessDetails")?.classList.add("hidden");
  $("marketplaceTop")?.classList.remove("hidden");

  if (currentDetailSource === "category") {
    $("categoryPage")?.classList.remove("hidden");
    $("home")?.classList.add("hidden");
  } else {
    $("home")?.classList.remove("hidden");
    $("categoryPage")?.classList.add("hidden");
  }
}

const backToListings = $("backToListings");

if (backToListings) {
  backToListings.addEventListener(
    "click",
    closeBusinessDetails
  );
}

/* =========================================================
   PROVIDER CATEGORY DROPDOWN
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
   START MARKETPLACE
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
   MAIN BOTTOM NAVIGATION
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

      // Hide secondary views first.
      categoryPage?.classList.add("hidden");
      details?.classList.add("hidden");

      // Show only the selected main section.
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

      // Update active navigation button.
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
