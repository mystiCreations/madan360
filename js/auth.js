
"use strict";

/* ACCOUNT STATE — use variables already declared in app.js */

/* LOAD ACCOUNT */
async function refreshAccount() {
  if (authRequestInProgress) return;

  authRequestInProgress = true;

  try {
    const client = window.supabaseClient;

    if (!client) {
      throw new Error("Supabase client is not initialized.");
    }

    const { data: sessionData, error: sessionError } =
      await client.auth.getSession();

    if (sessionError) throw sessionError;

    const session = sessionData.session;
    currentUser = session?.user || null;

    const signedOut = $("signedOut");
    const signedIn = $("signedIn");

    if (!currentUser) {
      currentProfile = null;

      signedOut?.classList.remove("hidden");
      signedIn?.classList.add("hidden");

      return;
    }

    signedOut?.classList.add("hidden");
    signedIn?.classList.remove("hidden");

    /* LOAD EXISTING PROFILE */
    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("id, full_name, phone, role")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (profileError) throw profileError;

    currentProfile = profile;

    /* CREATE PROFILE IF MISSING */
    if (!currentProfile) {
      const metadata = currentUser.user_metadata || {};

      const newProfile = {
        id: currentUser.id,
        full_name: metadata.full_name || "",
        phone: metadata.phone || "",
        role: metadata.requested_role === "provider"
          ? "provider"
          : "customer"
      };

      const { data: insertedProfile, error: insertError } =
        await client
          .from("profiles")
          .insert(newProfile)
          .select("id, full_name, phone, role")
          .maybeSingle();

      if (insertError) {
        currentProfile = newProfile;

        setAccountMessage(
          "You are logged in, but your profile could not be saved: " +
          errorText(insertError),
          true
        );
      } else {
        currentProfile = insertedProfile || newProfile;
        setAccountMessage("");
      }
    } else {
      setAccountMessage("");
    }

    /* DISPLAY USER INFORMATION */
    const displayName =
      currentProfile.full_name ||
      currentUser.user_metadata?.full_name ||
      currentUser.email ||
      "Madan 360 member";

    if ($("accountInfo")) {
      $("accountInfo").textContent = displayName;
    }

    if ($("accountRoleDisplay")) {
      $("accountRoleDisplay").textContent =
        String(currentProfile.role || "customer").toUpperCase() +
        " ACCOUNT · " +
        (currentUser.email || "");
    }

    /* ADMIN / PROVIDER AREA */
    const isAdmin = currentProfile.role === "admin";

    $("adminNotice")?.classList.toggle("hidden", !isAdmin);
    $("providerArea")?.classList.toggle("hidden", isAdmin);

    if (!isAdmin) {
      await loadMyApplicationStatus(currentUser.id);
    }
  } catch (error) {
    setAccountMessage(
      "Unable to load account details: " + errorText(error),
      true
    );

    // Do not falsely display the signed-out panel for a profile error.
    if (currentUser) {
      $("signedOut")?.classList.add("hidden");
      $("signedIn")?.classList.remove("hidden");
    }
  } finally {
    authRequestInProgress = false;
  }
}

/* LOG OUT */
const logoutButton = $("logoutButton");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    setButtonLoading(
      logoutButton,
      true,
      "Logging out…",
      "Log out"
    );

    try {
      const { error } = await window.supabaseClient.auth.signOut();

      if (error) throw error;

      currentUser = null;
      currentProfile = null;

      $("signedIn")?.classList.add("hidden");
      $("signedOut")?.classList.remove("hidden");

      window.location.href = "./login.html";
    } catch (error) {
      setAccountMessage(
        "Unable to log out: " + errorText(error),
        true
      );

      setButtonLoading(
        logoutButton,
        false,
        "Logging out…",
        "Log out"
      );
    }
  });
}

/* PROVIDER APPLICATION STATUS */
async function loadMyApplicationStatus(userId) {
  setApplicationMessage("Checking your application…");

  try {
    const { data, error } = await window.supabaseClient
      .from("provider_applications")
      .select("id, business_name, status, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) throw error;

    const statusElement = $("applicationStatus");

    if (!data || data.length === 0) {
      setApplicationMessage(
        "You have not submitted a business application yet."
      );

      statusElement?.classList.remove(
        "pending", "approved", "rejected"
      );

      return;
    }
const application = data[0];
const providerForm = $("providerForm");

if (application.status === "approved") {
  if (providerForm) {
    providerForm.classList.add("hidden");
  }

  $("accountRoleDisplay").textContent =
    "APPROVED BUSINESS · " + (currentUser?.email || "");

  setApplicationMessage(
    "Approved! Your business application has been accepted. " +
    "Business listing management will be available here."
  );

  statusElement?.classList.remove("pending", "rejected");
  statusElement?.classList.add("approved");

  return;
}

if (providerForm) {
  providerForm.classList.remove("hidden");
}
    const application = data[0];
    const status = String(application.status || "pending").toLowerCase();

    let message;

    if (status === "approved") {
      message = "Approved: " + application.business_name +
        ". Your application has been approved.";
    } else if (status === "rejected") {
      message = "Rejected: " + application.business_name +
        ". Please review your details before applying again.";
    } else {
      message = "Pending review: " + application.business_name +
        ". Your application is awaiting administrator review.";
    }

    setApplicationMessage(message);

    statusElement?.classList.remove(
      "pending", "approved", "rejected"
    );

    statusElement?.classList.add("status-label", status);
  } catch (error) {
    setApplicationMessage(
      "Unable to check application status: " + errorText(error),
      true
    );
  }
}

/* SUBMIT PROVIDER APPLICATION */
const providerForm = $("providerForm");

if (providerForm) {
  providerForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) {
      setAccountMessage(
        "Please log in before submitting an application.",
        true
      );
      return;
    }

    const businessName = $("businessName").value.trim();
    const phone = $("businessPhone").value.trim();
    const categoryId = $("providerCategory").value;
    const location = $("businessLocation").value.trim();
    const description = $("businessDescription").value.trim();
    const button = $("applyProviderButton");

    if (!businessName || !phone || !categoryId ||
        !location || !description) {
      setAccountMessage(
        "Please complete all business application fields.",
        true
      );
      return;
    }

    setButtonLoading(
      button, true, "Submitting…", "Submit application"
    );

    try {
      const client = window.supabaseClient;

      const { data: existing, error: checkError } = await client
        .from("provider_applications")
        .select("id, status")
        .eq("user_id", currentUser.id)
        .eq("status", "pending")
        .limit(1);

      if (checkError) throw checkError;

      if (existing?.length) {
        setAccountMessage(
          "You already have an application awaiting review."
        );

        await loadMyApplicationStatus(currentUser.id);
        return;
      }

      const { error } = await client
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

      setAccountMessage(
        "Your business application was submitted successfully."
      );

      await loadMyApplicationStatus(currentUser.id);

      providerForm.reset();
      populateProviderCategories();
    } catch (error) {
      setAccountMessage(
        "Application submission failed: " + errorText(error),
        true
      );
    } finally {
      setButtonLoading(
        button, false, "Submitting…", "Submit application"
      );
    }
  });
}

/* BRAND HOME LINK */
const brandHome = $("brandHome");

if (brandHome) {
  brandHome.addEventListener("click", event => {
    event.preventDefault();

    closeBusinessDetails();

    $("categoryPage")?.classList.add("hidden");
    $("home")?.classList.remove("hidden");
    $("marketplaceTop")?.classList.remove("hidden");
    $("account")?.classList.remove("hidden");

    document.querySelectorAll(".bottom-nav [data-target]").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.target === "marketplaceTop"
      );
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

/* AUTH SESSION CHANGES */
window.supabaseClient.auth.onAuthStateChange((event, session) => {
  if (
    event === "SIGNED_IN" ||
    event === "SIGNED_OUT" ||
    event === "USER_UPDATED" ||
    event === "INITIAL_SESSION" ||
    event === "TOKEN_REFRESHED"
  ) {
    // Defer Supabase queries until its auth callback has finished.
    Promise.resolve().then(() => refreshAccount());
  }
});

/* STARTUP */
refreshAccount();
