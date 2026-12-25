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
  element.textContent = message;
  element.classList.toggle("error", Boolean(isError));
}

function setAuthMessage(message = "", isError = false) {
  const element = $("authMessage");
  element.textContent = message;
  element.classList.toggle("error", Boolean(isError));
}

function setAccountMessage(message = "", isError = false) {
  const element = $("accountMessage");
  element.textContent = message;
  element.classList.toggle("error", Boolean(isError));
}

function setApplicationMessage(message = "", isError = false) {
  const element = $("applicationStatus");
  element.textContent = message;
  element.classList.toggle("error", Boolean(isError));
}

function errorText(error, fallback = "Something went wrong.") {
  if (!error) return fallback;
  return error.message || fallback;
}

function showEmpty(container, message) {
  container.replaceChildren();
  container.appendChild(makeElement("div", message, "empty-state"));
}

function formatPrice(price) {
  if (price === null || price === undefined || price === "") return "";
  const number = Number(price);
  if (Number.isFinite(number)) {
    return "₹" + number.toLocaleString("en-IN");
  }
  return String(price);
}



function categoryIcon(categoryId) {
  const category = allCategories.find(
    item => String(item.id) === String(categoryId)
  );

  if (!category) return "🏪";

  const savedIcon = String(category.icon || "").trim();

  // Preserve existing emoji icons; don't display icon names as text.
  if (savedIcon && !/^[a-z0-9_-]+$/i.test(savedIcon)) {
    return savedIcon;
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
  button.disabled = loading;
  button.textContent = loading ? loadingText : normalText;
}

function safePhone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "");
}

/* CATEGORY LIST */
async function loadCategories() {
  const container = $("categories");
  container.replaceChildren();
  container.appendChild(makeElement("div", "Loading categories…", "empty-state"));

  try {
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
  const searchTerm = $("search").value.trim().toLowerCase();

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
  $("home").classList.add("hidden");
  $("categoryPage").classList.remove("hidden");
  $("categoryTitle").textContent = category.name || "Services";

  const container = $("results");
  showEmpty(container, "Loading services…");

  try {
    const { data, error } = await supabaseClient
      .from("listings")
      .select("id, title, description, price, location, status, contact_phone, category_id")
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

$("backButton").addEventListener("click", () => {
  $("categoryPage").classList.add("hidden");
  $("home").classList.remove("hidden");
  window.scrollTo({ top: $("home").offsetTop - 80, behavior: "smooth" });
});

$("search").addEventListener("input", renderCategories);

/* MARKETPLACE LISTINGS */
async function loadTrendingListings() {
  const container = $("trendingListings");
  showEmpty(container, "Loading listings…");

  try {
    const { data, error } = await supabaseClient
      .from("listings")
      .select("id, title, description, price, location, status, contact_phone, category_id")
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
      ". Check that the listings table and its public read policy are configured."
    );
  }
}

function renderListingCards(listings, container, source) {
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
      card.appendChild(makeElement("div", price, "listing-price"));
    }

    const button = makeElement("button", "View details", "primary-button");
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
  const searchTerm = $("marketSearch").value.trim().toLowerCase();
  const location = $("locationSelect").value.trim().toLowerCase();

  const filtered = marketplaceListings.filter(listing => {
    const text = [
      listing.title,
      listing.description,
      listing.location
    ].join(" ").toLowerCase();

    const matchesSearch = !searchTerm || text.includes(searchTerm);
    const listingLocation = String(listing.location || "").toLowerCase();

    let matchesLocation = true;

    if (location === "other") {
      const knownLocations = [
        "shopian", "pulwama", "srinagar", "anantnag",
        "kulgam", "budgam", "baramulla"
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

$("marketSearch").addEventListener("input", renderTrendingListings);
$("locationSelect").addEventListener("change", renderTrendingListings);

$("heroSearchForm").addEventListener("submit", event => {
  event.preventDefault();
  closeBusinessDetails();
  $("marketplaceTop").scrollIntoView({ behavior: "smooth" });
  renderTrendingListings();
});

/* BUSINESS DETAILS */
function openBusinessDetails(listing, source = "marketplace") {
  currentDetailSource = source;

  $("businessDetailIcon").textContent = categoryIcon(listing.category_id);
  $("businessDetailTitle").textContent = listing.title || "Local service";
  $("businessDetailLocation").textContent =
    "📍 " + (listing.location || "Location not provided");

  $("businessDetailPrice").textContent = formatPrice(listing.price);
  $("businessDetailPrice").classList.toggle(
    "hidden",
    !formatPrice(listing.price)
  );

  $("businessDetailDescription").textContent =
    listing.description || "No description has been provided.";

  const phone = safePhone(listing.contact_phone);
  const callButton = $("businessCallButton");
  const noPhoneButton = $("businessNoPhone");

  if (phone) {
    callButton.href = "tel:" + phone;
    callButton.classList.remove("hidden");
    noPhoneButton.classList.add("hidden");
  } else {
    callButton.removeAttribute("href");
    callButton.classList.add("hidden");
    noPhoneButton.classList.remove("hidden");
  }

  $("marketplaceTop").classList.add("hidden");
  $("home").classList.add("hidden");
  $("categoryPage").classList.add("hidden");
  $("businessDetails").classList.remove("hidden");
  setStatus("");

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function closeBusinessDetails() {
  $("businessDetails").classList.add("hidden");
  $("marketplaceTop").classList.remove("hidden");

  if (currentDetailSource === "category") {
    $("categoryPage").classList.remove("hidden");
    $("home").classList.add("hidden");
  } else {
    $("home").classList.remove("hidden");
    $("categoryPage").classList.add("hidden");
  }
}

$("backToListings").addEventListener("click", () => {
  closeBusinessDetails();
});

/* PROVIDER CATEGORY SELECT */
function populateProviderCategories() {
  const select = $("providerCategory");
  const previousValue = select.value;

  select.replaceChildren();
  select.appendChild(
    new Option("Select a category", "")
  );

  allCategories.forEach(category => {
    select.appendChild(
      new Option(category.name || "Category", String(category.id))
    );
  });

  if (previousValue) select.value = previousValue;
}

function loadProviderCategories() {
  populateProviderCategories();
}

/* AUTHENTICATION */
function showLoginForm() {
  $("loginForm").classList.remove("hidden");
  $("signupForm").classList.add("hidden");
  $("showLoginTab").className = "primary-button";
  $("showSignupTab").className = "secondary-button";
  setAuthMessage("");
}

function showSignupForm() {
  $("loginForm").classList.add("hidden");
  $("signupForm").classList.remove("hidden");
  $("showLoginTab").className = "secondary-button";
  $("showSignupTab").className = "primary-button";
  setAuthMessage("");
}

$("showLoginTab").addEventListener("click", showLoginForm);
$("showSignupTab").addEventListener("click", showSignupForm);

async function refreshAccount() {
  if (authRequestInProgress) return;
  authRequestInProgress = true;

  try {
    const { data: userData, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    currentUser = userData.user || null;

    if (!currentUser) {
      currentProfile = null;
      $("signedOut").classList.remove("hidden");
      $("signedIn").classList.add("hidden");
      setAuthMessage("");
      return;
    }

    $("signedOut").classList.add("hidden");
    $("signedIn").classList.remove("hidden");

    const { data: profile, error: profileError } =
      await supabaseClient
        .from("profiles")
        .select("id, full_name, phone, role")
        .eq("id", currentUser.id)
        .maybeSingle();

    if (profileError) throw profileError;

    currentProfile = profile;

    if (!currentProfile) {
      const metadata = currentUser.user_metadata || {};
      const requestedRole = metadata.requested_role === "provider"
        ? "provider"
        : "customer";

      const newProfile = {
        id: currentUser.id,
        full_name: metadata.full_name || "",
        phone: metadata.phone || "",
        role: requestedRole
      };

      const { data: insertedProfile, error: insertError } =
        await supabaseClient
          .from("profiles")
          .insert(newProfile)
          .select("id, full_name, phone, role")
          .maybeSingle();

      if (insertError) {
        setAccountMessage(
          "You are logged in, but your profile could not be created: " +
          errorText(insertError) +
          ". Check the profiles table permissions.",
          true
        );
        currentProfile = newProfile;
      } else {
        currentProfile = insertedProfile || newProfile;
        setAccountMessage("");
      }
    } else {
      setAccountMessage("");
    }

    const displayName =
      currentProfile.full_name ||
      currentUser.email ||
      "Madan 360 member";

    $("accountInfo").textContent = displayName;
    $("accountRoleDisplay").textContent =
      (currentProfile.role || "customer").toUpperCase() +
      " ACCOUNT · " + (currentUser.email || "");

    const isAdmin = currentProfile.role === "admin";

    $("adminNotice").classList.toggle("hidden", !isAdmin);
    $("providerArea").classList.toggle("hidden", isAdmin);

    if (!isAdmin) {
      await loadMyApplicationStatus(currentUser.id);
    }
  } catch (error) {
    setAccountMessage(
      "Unable to load account details: " + errorText(error),
      true
    );
  } finally {
    authRequestInProgress = false;
  }
}

$("signupFormElement").addEventListener("submit", async event => {
  event.preventDefault();

  const fullName = $("fullName").value.trim();
