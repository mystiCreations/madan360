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
    const phone = $("phone").value.trim();
  const email = $("email").value.trim();
  const password = $("password").value;
  const requestedRole = $("accountRole").value;
  const button = $("signupButton");

  if (!fullName || !phone || !email || !password) {
    setAuthMessage("Please complete all required fields.", true);
    return;
  }

  setButtonLoading(button, true, "Creating account…", "Create account");

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          phone,
          requested_role: requestedRole
        }
      }
    });

    if (error) throw error;

    if (data.session) {
      await refreshAccount();
      setAccountMessage("Your account has been created successfully.");
      $("account").scrollIntoView({ behavior: "smooth" });
    } else {
      setAuthMessage(
        "Account created. Check your email for the confirmation link, then return here and log in."
      );
      $("loginEmail").value = email;
      showLoginForm();
      setAuthMessage(
        "Account created. Check your email for the confirmation link, then log in."
      );
    }
  } catch (error) {
    setAuthMessage(errorText(error, "Unable to create account."), true);
  } finally {
    setButtonLoading(button, false, "Creating account…", "Create account");
  }
});

$("loginFormElement").addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;
  const button = $("loginButton");

  setButtonLoading(button, true, "Logging in…", "Log in");

  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    await refreshAccount();
    setAuthMessage("");
    $("account").scrollIntoView({ behavior: "smooth" });
  } catch (error) {
    setAuthMessage(
      errorText(error, "Unable to log in. Check your email and password."),
      true
    );
  } finally {
    setButtonLoading(button, false, "Logging in…", "Log in");
  }
});

$("logoutButton").addEventListener("click", async () => {
  const button = $("logoutButton");
  button.disabled = true;
  button.textContent = "Logging out…";

  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;

    currentUser = null;
    currentProfile = null;
    $("signedIn").classList.add("hidden");
    $("signedOut").classList.remove("hidden");
    showLoginForm();
    setAccountMessage("");
    setAuthMessage("You have been logged out.");
  } catch (error) {
    setAccountMessage(
      "Unable to log out: " + errorText(error),
      true
    );
  } finally {
    button.disabled = false;
    button.textContent = "Log out";
  }
});

/* PROVIDER APPLICATION STATUS */
async function loadMyApplicationStatus(userId) {
  setApplicationMessage("Checking your application…");

  try {
    const { data, error } = await supabaseClient
      .from("provider_applications")
      .select("id, business_name, status, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) throw error;

    if (!data || data.length === 0) {
      setApplicationMessage("You have not submitted a business application yet.");
      return;
    }

    const application = data[0];
    const status = String(application.status || "pending").toLowerCase();

    const message = status === "approved"
      ? "Approved: " + application.business_name +
        ". Your application has been approved."
      : status === "rejected"
      ? "Rejected: " + application.business_name +
        ". Please review your details before submitting another application."
      : "Pending review: " + application.business_name +
        ". Your application is awaiting administrator review.";

    setApplicationMessage(message);

    $("applicationStatus").classList.remove(
      "pending", "approved", "rejected"
    );
    $("applicationStatus").classList.add("status-label", status);
  } catch (error) {
    setApplicationMessage(
      "Unable to check application status: " + errorText(error),
      true
    );
  }
}

/* SUBMIT PROVIDER APPLICATION */
$("providerForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) {
    setAccountMessage("Please log in before submitting an application.", true);
    return;
  }

  const businessName = $("businessName").value.trim();
  const phone = $("businessPhone").value.trim();
  const categoryId = $("providerCategory").value;
  const location = $("businessLocation").value.trim();
  const description = $("businessDescription").value.trim();
  const button = $("applyProviderButton");

  if (!businessName || !phone || !categoryId || !location || !description) {
    setAccountMessage("Please complete all business application fields.", true);
    return;
  }

  setButtonLoading(
    button, true, "Submitting…", "Submit application"
  );

  try {
    const { data: existing, error: checkError } =
      await supabaseClient
        .from("provider_applications")
        .select("id, status")
        .eq("user_id", currentUser.id)
        .eq("status", "pending")
        .limit(1);

    if (checkError) throw checkError;

    if (existing && existing.length) {
      setAccountMessage(
        "You already have an application awaiting review."
      );
      await loadMyApplicationStatus(currentUser.id);
      return;
    }

    const { error } = await supabaseClient
      .from("provider_applications")
      .insert({
        user_id: currentUser.id,
        business_name: businessName,
        phone,
        category_id: Number(categoryId),
        location,
        description,
        status: "pending"
      });

    if (error) throw error;

    setAccountMessage("Your business application was submitted successfully.");
    await loadMyApplicationStatus(currentUser.id);
    $("providerForm").reset();
    populateProviderCategories();
  } catch (error) {
    setAccountMessage(
      "Application submission failed: " + errorText(error) +
      ". Check the provider_applications table permissions and column names.",
      true
    );
  } finally {
    setButtonLoading(
      button, false, "Submitting…", "Submit application"
    );
  }
});
/* BOTTOM NAVIGATION */
document.querySelectorAll(".bottom-nav button").forEach(button => {
  button.addEventListener("click", () => {
    const targetId = button.dataset.target;

    if (!$("businessDetails").classList.contains("hidden")) {
      closeBusinessDetails();
    }

    if (targetId === "home") {
      $("categoryPage").classList.add("hidden");
      $("home").classList.remove("hidden");
    }

    document.querySelectorAll(".bottom-nav button").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    const target = $(targetId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
});

$("brandHome").addEventListener("click", event => {
  event.preventDefault();
  closeBusinessDetails();
  $("categoryPage").classList.add("hidden");
  $("home").classList.remove("hidden");
  $("marketplaceTop").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

/* AUTH SESSION CHANGES */
supabaseClient.auth.onAuthStateChange((event, session) => {
  if (
    event === "SIGNED_IN" ||
    event === "SIGNED_OUT" ||
    event === "USER_UPDATED" ||
    event === "INITIAL_SESSION"
  ) {
    Promise.resolve().then(() => refreshAccount());
  }
});

/* STARTUP */
loadProviderCategories();
loadCategories();
loadTrendingListings();
refreshAccount();
