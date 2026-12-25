
"use strict";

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


function categoryIcon(categoryId) {
  const category = allCategories.find(
    item => String(item.id) === String(categoryId)
  );

  if (!category) return "🏪";

  const name = String(category.name || "").trim().toLowerCase();

  const icons = {
    "groceries & shops": "🛒",
    "food & delivery": "🍔",
    "room rentals": "🏠",
    "home & professional services": "🔧",
    "beauty & personal care": "💇",
    "education & learning": "🎓",
    "events & digital services": "📸"
  };

  return icons[name] || "✨";
}


  const name = String(category.name || "").toLowerCase();

  const icons = [
    { words: ["grocer", "grocery", "vegetable", "fruit"], icon: "🛒" },
    { words: ["ride", "taxi", "transport"], icon: "🚕" },
    { words: ["food", "tiffin", "restaurant", "beverage"], icon: "🍔" },
    { words: ["room", "hostel", "accommodation"], icon: "🏠" },
    { words: ["home service", "repair", "maintenance", "plumb", "electric"], icon: "🔧" },
    { words: ["beauty", "personal care", "salon", "spa"], icon: "💇" },
    { words: ["education", "tutoring", "tutor", "school"], icon: "📚" },
    { words: ["software", "digital", "laptop", "computer", "technology"], icon: "💻" },
    { words: ["shopping", "retail", "shop", "store"], icon: "🛍️" },
    { words: ["book"], icon: "📚" },
    { words: ["delivery", "courier"], icon: "📦" },
    { words: ["health", "medical", "doctor"], icon: "🏥" },
    { words: ["construction", "carpenter", "building"], icon: "🛠️" },
    { words: ["farm", "agriculture", "garden"], icon: "🌱" },
    { words: ["fashion", "tailor", "clothing"], icon: "👕" },
    { words: ["photo", "event"], icon: "📸" }
  ];

  const match = icons.find(item =>
    item.words.some(word => name.includes(word))
  );

  return match ? match.icon : "✨";
}

function setButtonLoading(button, loading, loadingText, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? loadingText : normalText;
}

function safePhone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "");
}

/* CATEGORY LIST */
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

    allCategories = data || [];

    renderCategories();
    populateProviderCategories();
  } catch (error) {
    showEmpty(
      container,
      "Unable to load categories: " + errorText(error)
    );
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
    String(category.name || "").toLowerCase().includes(searchTerm)
  );

  if (!filtered.length) {
    showEmpty(container, "No matching categories found.");
    return;
  }

  filtered.forEach(category => {
    const button = makeElement("button", "", "category-card");
    button.type = "button";

    button.appendChild(
      makeElement("span", categoryIcon(category.id), "category-icon")
    );

    button.appendChild(
      makeElement("span", category.name || "Services", "category-name")
    );

    button.appendChild(
      makeElement("span", "›", "category-arrow")
    );

    button.addEventListener("click", () => openCategory(category));

    container.appendChild(button);
  });
}

async function openCategory(category) {
  closeBusinessDetails();

  const home = $("home");
  const categoryPage = $("categoryPage");
  const title = $("categoryTitle");
  const container = $("results");

  if (home) home.classList.add("hidden");
  if (categoryPage) categoryPage.classList.remove("hidden");

  if (title) title.textContent = category.name || "Services";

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
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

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

const categorySearch = $("search");

if (categorySearch) {
  categorySearch.addEventListener("input", renderCategories);
}

/* MARKETPLACE LISTINGS */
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
      "Unable to load listings: " + errorText(error) +
      ". Check the listings table and its read permissions."
    );
  }
}

function renderListingCards(listings, container, source) {
  if (!container) return;

  container.replaceChildren();

  if (!listings.length) {
    showEmpty(container, "No active listings found here yet.");
    return;
  }

  listings.forEach(listing => {
    const card = makeElement("article", "", "listing-card");

    card.appendChild(
      makeElement("h3", listing.title || "Local service")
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
        makeElement("p", listing.description, "listing-description")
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

function renderTrendingListings() {
  const container = $("trendingListings");
  if (!container) return;

  const searchInput = $("marketSearch");
  const locationSelect = $("locationSelect");

  const searchTerm = searchInput
    ? searchInput.value.trim().toLowerCase()
    : "";

  const location = locationSelect
    ? locationSelect.value.trim().toLowerCase()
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

  renderListingCards(filtered, container, "marketplace");
}

const marketSearch = $("marketSearch");

if (marketSearch) {
  marketSearch.addEventListener("input", renderTrendingListings);
}

const locationSelect = $("locationSelect");

if (locationSelect) {
  locationSelect.addEventListener("change", renderTrendingListings);
}

const heroSearchForm = $("heroSearchForm");

if (heroSearchForm) {
  heroSearchForm.addEventListener("submit", event => {
    event.preventDefault();
    closeBusinessDetails();

    const marketplaceTop = $("marketplaceTop");

    if (marketplaceTop) {
      marketplaceTop.scrollIntoView({ behavior: "smooth" });
    }

    renderTrendingListings();
  });
}

/* BUSINESS DETAILS */
function openBusinessDetails(listing, source = "marketplace") {
  currentDetailSource = source;

  const icon = $("businessDetailIcon");
  const title = $("businessDetailTitle");
  const location = $("businessDetailLocation");
  const priceElement = $("businessDetailPrice");
  const description = $("businessDetailDescription");
  const callButton = $("businessCallButton");
  const noPhoneButton = $("businessNoPhone");

  if (icon) icon.textContent = categoryIcon(listing.category_id);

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
      listing.description || "No description has been provided.";
  }

  const phone = safePhone(listing.contact_phone);

  if (phone) {
    if (callButton) {
      callButton.href = "tel:" + phone;
      callButton.classList.remove("hidden");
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

  window.scrollTo({ top: 0, behavior: "smooth" });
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
  backToListings.addEventListener("click", closeBusinessDetails);
}

/* PROVIDER CATEGORY SELECT */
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
        category.name || "Category",
        String(category.id)
      )
    );
  });

  if (previousValue) {
    select.value = previousValue;
  }
}

function loadProviderCategories() {
  populateProviderCategories();
}

/* START MARKETPLACE INDEPENDENTLY OF AUTH */
function startMarketplace() {
  loadCategories();
  loadTrendingListings();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startMarketplace, {
    once: true
  });
} else {
  startMarketplace();
}
/* MAIN BOTTOM NAVIGATION */
document.querySelectorAll(".bottom-nav button[data-target]").forEach(button => {
  button.addEventListener("click", function () {
    const targetId = this.dataset.target;

    const marketplace = document.getElementById("marketplaceTop");
    const categories = document.getElementById("home");
    const account = document.getElementById("account");
    const categoryPage = document.getElementById("categoryPage");
    const details = document.getElementById("businessDetails");

    // Hide secondary views first.
    categoryPage?.classList.add("hidden");
    details?.classList.add("hidden");

    // Show the selected main section only.
    marketplace?.classList.toggle("hidden", targetId !== "marketplaceTop");
    categories?.classList.toggle("hidden", targetId !== "home");
    account?.classList.toggle("hidden", targetId !== "account");

    // Update selected navigation button.
    document.querySelectorAll(".bottom-nav button[data-target]")
      .forEach(navButton => {
        navButton.classList.toggle("active", navButton === this);
      });

    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});
