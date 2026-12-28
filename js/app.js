
"use strict";

/* =========================================================
   MADAN 360 — MAIN MARKETPLACE
   Seven categories | Smart search | Listings | Navigation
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

function normalizeText(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function errorText(error, fallback = "Something went wrong.") {
  return error?.message || fallback;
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

function showEmpty(container, message) {
  if (!container) return;

  container.replaceChildren();
  container.appendChild(
    makeElement("div", message, "empty-state")
  );
}

function getSupabaseClient() {
  if (!window.supabaseClient) {
    throw new Error("Supabase client is not initialized.");
  }

  return window.supabaseClient;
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

function formatListingPrice(listing) {
  const price = formatPrice(listing.price);
  const unit = String(listing.price_unit || "").trim();

  if (!price) return "";
  if (!unit) return price;

  return price + " / " + unit.replace(/^\/+/, "");
}

function safePhone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "");
}

/* =========================================================
   2. SEVEN APPROVED CATEGORIES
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

function getCategoryName(categoryId) {
  const category = allCategories.find(
    item => String(item.id) === String(categoryId)
  );

  return category?.name || "";
}

function categoryIcon(categoryId) {
  const icons = {
    "groceries & shops": "🛒",
    "food & delivery": "🍔",
    "room rentals": "🏠",
    "home & professional services": "🔧",
    "beauty & personal care": "💇",
    "education & learning": "🎓",
    "events & digital services": "📸"
  };

  return icons[
    normalizeText(getCategoryName(categoryId))
  ] || "🏪";
}

/* Listing type labels */

function getListingTypeInfo(type) {
  const value = normalizeText(type).replace(/[_-]+/g, " ");

  if (
    ["product", "products", "goods", "item", "items"]
      .includes(value)
  ) {
    return { label: "🛍️ Product", value: "product" };
  }

  if (
    [
      "rental",
      "rentals",
      "room",
      "rooms",
      "accommodation",
      "property",
      "vehicle rental"
    ].includes(value)
  ) {
    return { label: "🏠 Rental", value: "rental" };
  }

  if (
    ["cab", "taxi", "ride", "rides", "transport"]
      .includes(value)
  ) {
    return { label: "🚕 Transport", value: "transport" };
  }

  if (
    ["service", "services", ""].includes(value)
  ) {
    return { label: "🛠️ Service", value: "service" };
  }

  return {
    label: "📌 " + String(type).trim(),
    value
  };
}

/* Availability labels */

function getAvailabilityLabel(status) {
  const value = normalizeText(status);

  const labels = {
    available: "Available",
    unavailable: "Unavailable",
    busy: "Currently busy",
    booked: "Booked",
    sold: "Sold",
    out_of_stock: "Out of stock",
    "out of stock": "Out of stock"
  };

  return labels[value] || "";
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
        "Expected seven approved categories. Found:",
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
    const button = makeElement("button", "", "category-card");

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

const categorySearch = $("search");

if (categorySearch) {
  categorySearch.addEventListener("input", renderCategories);
}

/* =========================================================
   4. CATEGORY LISTINGS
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
  "id, title, description, price, price_unit, location, status, contact_phone, category_id, listing_type, availability_status, quantity, details, created_at"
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
  "id, title, description, price, price_unit, location, status, contact_phone, category_id, listing_type, availability_status, quantity, details, created_at"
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
    const card = makeElement("article", "", "listing-card");

    /* Listing photo */

const imageUrl = Array.isArray(listing.details?.images)
  ? listing.details.images[0]?.url
  : null;

if (imageUrl) {
  const image = makeElement("img", "", "listing-card-image");

  image.src = imageUrl;
  image.alt = listing.title || "Listing photo";
  image.loading = "lazy";

  image.onerror = () => {
    image.remove();
  };

  card.appendChild(image);
}

/* Listing title */

card.appendChild(
  makeElement("h3", listing.title || "Local listing")
);

    /* Category badge */

    const categoryName = getCategoryName(listing.category_id);

    if (categoryName) {
      card.appendChild(
        makeElement(
          "span",
          categoryIcon(listing.category_id) + " " + categoryName,
          "listing-category-badge"
        )
      );
    }

    /* Listing type badge */

    const typeInfo = getListingTypeInfo(listing.listing_type);

    card.appendChild(
      makeElement(
        "span",
        typeInfo.label,
        "listing-type-badge"
      )
    );

    /* Location */

    card.appendChild(
      makeElement(
        "div",
        "📍 " + (listing.location || "Location not provided"),
        "listing-location"
      )
    );

    /* Availability */

    const availability = getAvailabilityLabel(
      listing.availability_status
    );

    if (availability) {
      const availabilityElement = makeElement(
        "span",
        availability,
        "listing-availability"
      );

      availabilityElement.classList.toggle(
        "unavailable",
        ["unavailable", "booked", "sold", "out of stock"]
          .includes(normalizeText(availability))
      );

      card.appendChild(availabilityElement);
    }

    /* Description */

    if (listing.description) {
      card.appendChild(
        makeElement(
          "p",
          listing.description,
          "listing-description"
        )
      );
    }

    /* Price and unit */

    const price = formatListingPrice(listing);

    if (price) {
      card.appendChild(
        makeElement("div", price, "listing-price")
      );
    }

    /* Quantity for product listings, when provided */

    if (
      typeInfo.value === "product" &&
      listing.quantity !== null &&
      listing.quantity !== undefined &&
      listing.quantity !== ""
    ) {
      card.appendChild(
        makeElement(
          "div",
          "Quantity: " + listing.quantity,
          "listing-quantity"
        )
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
   7. SMART SEARCH AND LOCATION FILTER
   ========================================================= */

function renderTrendingListings() {
  const container = $("trendingListings");
  if (!container) return;

  const searchTerm = normalizeText($("marketSearch")?.value);
  const location = normalizeText($("locationSelect")?.value);

  const searchWords = searchTerm
    .split(/\s+/)
    .filter(Boolean);

  const filtered = marketplaceListings.filter(listing => {
    const categoryName = getCategoryName(listing.category_id);
    const typeInfo = getListingTypeInfo(listing.listing_type);

    const searchableText = normalizeText([
      listing.title,
      listing.description,
      listing.location,
      categoryName,
      listing.listing_type,
      typeInfo.label,
      listing.price,
      listing.price_unit,
      listing.availability_status
    ].filter(value =>
      value !== null &&
      value !== undefined &&
      value !== ""
    ).join(" "));

    const matchesSearch = searchWords.every(word =>
      searchableText.includes(word)
    );

    const listingLocation = normalizeText(listing.location);
    let matchesLocation = true;

    if (location === "other") {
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

/* Marketplace search */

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
   8. LISTING DETAILS AND CONTACT
   ========================================================= */


function openBusinessDetails(listing, source = "marketplace") {
  if (!listing) return;

  currentDetailSource = source;

  const page = $("businessDetails");
  const card = page?.querySelector(".detail-card");
  if (!page || !card) return;

  const typeInfo = getListingTypeInfo(listing.listing_type);
  const isProduct = typeInfo.value === "product";

  card.dataset.listingType = isProduct ? "product" : typeInfo.value;

  const icon = $("businessDetailIcon");
  const title = $("businessDetailTitle");
  const location = $("businessDetailLocation");
  const price = $("businessDetailPrice");
  const description = $("businessDetailDescription");
  const callButton = $("businessCallButton");
  const noPhoneButton = $("businessNoPhone");

  // Create the photo gallery once and place it above the product title.
  let gallery = $("businessDetailPhotos");

  if (!gallery) {
    gallery = document.createElement("div");
    gallery.id = "businessDetailPhotos";
    gallery.className = "business-detail-photos";
  }

  const images = Array.isArray(listing.details?.images)
    ? listing.details.images.filter(item => item?.url)
    : [];

  gallery.replaceChildren();

  if (images.length) {
    images.forEach((item, index) => {
      const image = document.createElement("img");
      image.src = item.url;
      image.alt = (listing.title || "Listing") + " photo " + (index + 1);
      image.loading = index === 0 ? "eager" : "lazy";
      image.onerror = () => image.remove();
      gallery.appendChild(image);
    });
  } else {
    const placeholder = document.createElement("div");
    placeholder.className = "detail-image-placeholder";
    placeholder.textContent = isProduct ? "🛍️" : categoryIcon(listing.category_id);
    placeholder.setAttribute("aria-label", "No listing photo available");
    gallery.appendChild(placeholder);
  }

  // Put the gallery first inside the product detail card.
  card.insertBefore(gallery, card.firstChild);

  if (icon) {
    icon.textContent = categoryIcon(listing.category_id);
    icon.classList.toggle("hidden", isProduct);
  }

  if (title) title.textContent = listing.title || "Local listing";

  if (location) {
    location.textContent = listing.location
      ? "📍 " + listing.location
      : "Location not provided";
  }

  if (price) {
    price.textContent = formatListingPrice(listing) || "Price on request";
    price.classList.toggle("price-not-set", !formatListingPrice(listing));
  }

  // Show the description separately from product information.
  if (description) {
    description.replaceChildren();

    const heading = document.createElement("h3");
    heading.className = "detail-section-heading";
    heading.textContent = isProduct ? "Product details" : "About this listing";
    description.appendChild(heading);

    const text = document.createElement("p");
    text.className = "detail-description-text";
    text.textContent = listing.description || "No description provided.";
    description.appendChild(text);

    const facts = document.createElement("div");
    facts.className = "detail-facts";

    const addFact = (label, value) => {
      if (value === null || value === undefined || value === "") return;

      const row = document.createElement("div");
      row.className = "detail-fact";

      const name = document.createElement("span");
      name.className = "detail-fact-label";
      name.textContent = label;

      const detail = document.createElement("span");
      detail.className = "detail-fact-value";
      detail.textContent = String(value);

      row.append(name, detail);
      facts.appendChild(row);
    };

    addFact("Listing type", typeInfo.label);
    addFact("Availability", getAvailabilityLabel(listing.availability_status));

    if (isProduct) {
      addFact(
        "Quantity available",
        listing.quantity === null || listing.quantity === undefined
          ? ""
          : listing.quantity
      );

      const extras = listing.details || {};
      if (extras.brand) addFact("Brand", extras.brand);
      if (extras.price_unit) addFact("Sold by", extras.price_unit);
    }

    if (facts.children.length) description.appendChild(facts);
  }

  // Show the appropriate contact action when a phone number exists.
  const phone = safePhone(listing.contact_phone);

  if (callButton) {
    if (phone) {
      callButton.href = "tel:" + phone;
      callButton.classList.remove("hidden");
      callButton.textContent = isProduct ? "Contact seller" : "Call Business";
    } else {
      callButton.removeAttribute("href");
      callButton.classList.add("hidden");
    }
  }

  if (noPhoneButton) {
    noPhoneButton.classList.toggle("hidden", Boolean(phone));
  }

  // Hide other pages and show the details.
  $("marketplaceTop")?.classList.add("hidden");
  $("home")?.classList.add("hidden");
  $("categoryPage")?.classList.add("hidden");
  $("account")?.classList.add("hidden");
  page.classList.remove("hidden");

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
  backToListings.addEventListener("click", closeBusinessDetails);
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
      new Option(category.name, String(category.id))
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

      $("categoryPage")?.classList.add("hidden");
      $("businessDetails")?.classList.add("hidden");

      $("marketplaceTop")?.classList.toggle(
        "hidden",
        targetId !== "marketplaceTop"
      );

      $("home")?.classList.toggle(
        "hidden",
        targetId !== "home"
      );

      $("account")?.classList.toggle(
        "hidden",
        targetId !== "account"
      );

      currentDetailSource = "marketplace";

      document
        .querySelectorAll(".bottom-nav button[data-target]")
        .forEach(navButton => {
          navButton.classList.toggle(
            "active",
            navButton === this
          );
        });

      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
