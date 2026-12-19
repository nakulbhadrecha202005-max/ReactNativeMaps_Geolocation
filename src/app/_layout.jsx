
import { useEffect, useRef, useState } from "react";

import {
  StatusBar,
  Text,

  View,
  useWindowDimensions,
  ScrollView,
  StyleSheet,
  Alert,
} from "react-native";
import { TouchableOpacity } from "react-native";


import { Ionicons } from "@expo/vector-icons";
import { Slot, Stack, usePathname, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { onAuthStateChanged } from "firebase/auth";
import { logoutUser } from "./context/logout";
import { auth } from "./context/firebase";
export default function Layout() {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();

  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const desktopScrollRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [sessionUser, setSessionUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setSessionUser(user || null);
    });

    return unsubscribe;
  }, []);

  const userName =
    sessionUser?.displayName ||
    sessionUser?.email?.split("@")[0] ||
    "User";

  const userEmail = sessionUser?.email || "";
  const isDesktop = mounted && width >= 1000;
  const isTablet = mounted && width >= 650 && width < 1000;
  const isMobile = !mounted || width < 650;

  useEffect(() => {
    if (isDesktop) {
      desktopScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [pathname, isDesktop]);
  const colors = {
    cream: "#EFE8DD",
    teal: "#76ABAE",
    dark: "#303841",
    coral: "#D98268",
    muted: "#747B80",
    border: "#D8D0C4",
    white: "#FFFFFF",
    light: "#F8F6F1",
    paleTeal: "#E3EEEE",
    paleCoral: "#F4E5DF",
  };

  const styles = getStyles(colors, isDesktop, isTablet, isMobile);

  // --------------------------------
  // NAVIGATION ACTIONS
  // --------------------------------

  const navigate = (path) => {
    setMenuOpen(false);
    router.push(path);
  };

  const isActive = (path) => {
    const current = pathname.toLowerCase();
    const target = path.toLowerCase();

    return (
      current === target ||
      (target !== "/" && current.startsWith(target + "/"))
    );
  };

  const handleNavigation = async (name, path) => {
    setMenuOpen(false);

    if (name === "Logout") {
      try {
        const success = await logoutUser();

        if (success) {
          router.replace("/Container/Login");
        } else {
          Alert.alert(
            "Logout failed",
            "Unable to logout. Please try again."
          );
        }
      } catch (error) {
        console.log("Logout error:", error);

        Alert.alert(
          "Error",
          "Something went wrong while logging out."
        );
      }

      return;
    }

    router.push(path);
  };

  // --------------------------------
  // STATIC NAVIGATION COMPONENT
  // --------------------------------

  const NavLink = ({ label, path, icon }) => {
    const active = isActive(path);

    return (
      <TouchableOpacity
        onPress={() => navigate(path)}
        activeOpacity={0.75}
        style={[
          styles.navLink,
          active && styles.activeNavLink,
        ]}
      >
        <Ionicons
          name={icon}
          size={17}
          color={active ? colors.teal : colors.dark}
        />

        <Text
          style={[
            styles.navLinkText,
            active && styles.activeNavLinkText,
          ]}
        >
          {label}
        </Text>

        {active && <View style={styles.activeIndicator} />}
      </TouchableOpacity>
    );
  };

  // --------------------------------
  // MOBILE QUICK LINK COMPONENT
  // --------------------------------

  const MobileQuickLink = ({ label, description, path, icon }) => {
    const active = isActive(path);

    return (
      <TouchableOpacity
        onPress={() => navigate(path)}
        activeOpacity={0.75}
        style={[
          styles.mobileQuickLink,
          active && styles.mobileQuickLinkActive,
        ]}
      >
        <View
          style={[
            styles.quickLinkIcon,
            active && styles.quickLinkIconActive,
          ]}
        >
          <Ionicons
            name={icon}
            size={20}
            color={active ? colors.dark : colors.muted}
          />
        </View>

        <View style={styles.quickLinkInfo}>
          <Text
            style={[
              styles.quickLinkTitle,
              active && styles.quickLinkTitleActive,
            ]}
          >
            {label}
          </Text>

          <Text style={styles.quickLinkDescription}>
            {description}
          </Text>
        </View>

        <Ionicons
          name="chevron-forward"
          size={17}
          color={colors.muted}
        />
      </TouchableOpacity>
    );
  };

  // --------------------------------
  // MOBILE BOTTOM NAV ITEM
  // --------------------------------

  const BottomNavItem = ({ label, path, icon }) => {
    const active = isActive(path);

    return (
      <TouchableOpacity
        onPress={() => navigate(path)}
        activeOpacity={0.75}
        style={styles.bottomNavItem}
      >
        <View
          style={[
            styles.bottomNavIcon,
            active && styles.bottomNavIconActive,
          ]}
        >
          <Ionicons
            name={icon}
            size={21}
            color={active ? colors.white : colors.muted}
          />
        </View>

        <Text
          numberOfLines={1}
          style={[
            styles.bottomNavText,
            active && styles.bottomNavTextActive,
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  // --------------------------------
  // ACCOUNT LINK COMPONENT
  // --------------------------------

  const AccountLink = ({ label, path, icon }) => {
    return (
      <TouchableOpacity
        onPress={() => handleNavigation(label, path)}
        activeOpacity={0.75}
        style={styles.accountLink}
      >
        <Ionicons
          name={icon}
          size={17}
          color={colors.muted}
        />

        <Text style={styles.accountLinkText}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  const headerSection = (
    /* =====================================
        WEBSITE HEADER
    ===================================== */

    <View style={styles.header}>
      {/* BRAND */}

      <TouchableOpacity
        onPress={() => navigate("/")}
        activeOpacity={0.8}
        style={styles.brand}
      >
        <View style={styles.brandMark}>
          <Ionicons
            name="navigate"
            size={20}
            color={colors.white}
          />
        </View>

        <View>
          <Text style={styles.brandName}>
            geo<Text style={styles.brandAccent}>map.</Text>
          </Text>

          {isDesktop && (
            <Text style={styles.brandCaption}>
              FAMILY CONNECTION
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {/* DESKTOP NAVIGATION */}

      {mounted && isDesktop && (
        <View style={styles.desktopNavigation}>
          <NavLink
            label="Home"
            path="/"
            icon="home-outline"
          />

          <NavLink
            label="Create Group"
            path="/Container/CreateGroup"
            icon="people-outline"
          />

          <NavLink
            label="Live Location"
            path="/Container/TrackLiveLocation"
            icon="navigate-outline"
          />

          <NavLink
            label="Members"
            path="/Container/Family_Head_Manage_Members"
            icon="person-add-outline"
          />

          <NavLink
            label="Join Group"
            path="/Container/JoinGroup"
            icon="people-outline"
          />
        </View>
      )}

      {/* DESKTOP ACCOUNT ACTIONS */}

      {mounted && isDesktop && (
        <View style={styles.headerActions}>

          <TouchableOpacity
            onPress={() => handleNavigation("Login", "/Container/Login")}
            style={styles.loginButton}
            activeOpacity={0.7}
          >
            <Ionicons name="log-in-outline" size={18} color={colors.charcoal} />
            <Text style={styles.loginButtonText}>Log in</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleNavigation("Signup", "/Container/Signup")}
            style={styles.signupButton}
            activeOpacity={0.8}
          >
            <Text style={styles.signupButtonText}>Get started</Text>
            <Ionicons name="arrow-forward" size={17} color={colors.white} />
          </TouchableOpacity>

          <TouchableOpacity
            // onPress={handleLogout}
            activeOpacity={0.8}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              paddingHorizontal: 16,
              paddingVertical: 11,
              borderRadius: 10,
              backgroundColor: "#D9534F",
              marginLeft: 8,
            }}
          >
            <Ionicons name="log-out-outline" size={18} color="#FFFFFF" />
            <Text
              style={{
                color: "#FFFFFF",
                fontSize: 14,
                fontWeight: "700",
              }}
            >
              Logout
            </Text>
          </TouchableOpacity>

        </View>
      )}

      {/* TABLET / MOBILE MENU BUTTON */}

      {mounted && !isDesktop && (
        <TouchableOpacity
          onPress={() => setMenuOpen(!menuOpen)}
          activeOpacity={0.75}
          style={[
            styles.menuButton,
            menuOpen && styles.menuButtonActive,
          ]}
        >
          <Ionicons
            name={menuOpen ? "close" : "menu"}
            size={24}
            color={colors.dark}
          />
        </TouchableOpacity>
      )}
    </View>
  );

  const footerSection = (
    /* =====================================
        DESKTOP WEBSITE FOOTER
    ===================================== */

    <View style={styles.footer}>
      {/* FOOTER BRAND */}

      <View style={styles.footerTop}>
        <View style={styles.footerBrandColumn}>
          <TouchableOpacity
            onPress={() => navigate("/")}
            style={styles.footerBrand}
          >
            <View style={styles.footerBrandMark}>
              <Ionicons
                name="navigate"
                size={18}
                color={colors.white}
              />
            </View>

            <Text style={styles.footerBrandName}>
              geo<Text style={styles.brandAccent}>map.</Text>
            </Text>
          </TouchableOpacity>

          <Text style={styles.footerDescription}>
            A simpler way to stay connected with
            the people who matter most.
          </Text>

          <View style={styles.footerTrust}>
            <Ionicons
              name="lock-closed-outline"
              size={14}
              color={colors.teal}
            />

            <Text style={styles.footerTrustText}>
              Your family space, managed by you.
            </Text>
          </View>
        </View>

        {/* QUICK LINKS */}

        <View style={styles.footerColumn}>
          <Text style={styles.footerHeading}>
            QUICK LINKS
          </Text>

          <TouchableOpacity
            onPress={() => navigate("/")}
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>
              Home
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              navigate("/Container/CreateGroup")
            }
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>
              Create Family Group
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              navigate("/Container/TrackLiveLocation")
            }
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>
              Live Location
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              navigate("/Container/AddMembers")
            }
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>
              Add Members
            </Text>
          </TouchableOpacity>
        </View>

        {/* ACCOUNT */}

        <View style={styles.footerColumn}>
          <Text style={styles.footerHeading}>
            YOUR ACCOUNT
          </Text>

          <TouchableOpacity
            onPress={() =>
              navigate("/Container/Login")
            }
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>
              Login
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              navigate("/Container/Signup")
            }
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>
              Create an account
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleNavigation("Logout", "/")}
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>
              Logout
            </Text>
          </TouchableOpacity>
        </View>

        {/* GET STARTED */}

        <View style={styles.footerCtaColumn}>
          <Text style={styles.footerHeading}>
            START WITH YOUR FAMILY
          </Text>

          <Text style={styles.footerCtaText}>
            Bring your family together in one
            private space.
          </Text>

          <TouchableOpacity
            onPress={() =>
              navigate("/Container/CreateGroup")
            }
            activeOpacity={0.8}
            style={styles.footerCtaButton}
          >
            <Text style={styles.footerCtaButtonText}>
              Create your space
            </Text>

            <Ionicons
              name="arrow-forward"
              size={16}
              color={colors.white}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* FOOTER BOTTOM */}

      <View style={styles.footerBottom}>
        <Text style={styles.copyright}>
          © 2026 GeoMap. All rights reserved.
        </Text>

        <Text style={styles.footerBottomTagline}>
          Made for the people who matter.
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "left", "right"]}
    >
      <StatusBar
        barStyle="dark-content"
        backgroundColor={colors.cream}
      />

      {mounted && isDesktop ? (
        <ScrollView
          ref={desktopScrollRef}
          style={styles.desktopScroll}
          contentContainerStyle={styles.desktopScrollContent}
        >
          {headerSection}

          {/* =====================================
              DESKTOP PAGE CONTENT
          ===================================== */}

          <View style={styles.desktopContent}>
            <Slot />
          </View>

          {footerSection}
        </ScrollView>
      ) : (
        <>
          {headerSection}

          {/* =====================================
              TABLET / MOBILE QUICK LINKS MENU
          ===================================== */}

          {mounted && !isDesktop && menuOpen && (
            <View style={styles.mobileMenu}>
              {/* <View style={styles.mobileMenuHeading}>
            <View>
              <Text style={styles.menuEyebrow}>
                GEOMAP NAVIGATION
              </Text>

              <Text style={styles.menuTitle}>
                Where would you like to go?
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setMenuOpen(false)}
              style={styles.menuCloseButton}
            >
              <Ionicons
                name="close"
                size={20}
                color={colors.dark}
              />
            </TouchableOpacity>
          </View> */}

              {/* QUICK LINKS */}

              {/* <Text style={styles.menuSectionLabel}>
            QUICK LINKS
          </Text> */}

              <MobileQuickLink
                label="Home"
                description="Your GeoMap dashboard"
                path="/"
                icon="home-outline"
              />

              <MobileQuickLink
                label="Create Group"
                description="Create and manage your family space"
                path="/Container/CreateGroup"
                icon="people-outline"
              />

              <MobileQuickLink
                label="Track Live Location"
                description="View your family's location"
                path="/Container/TrackLiveLocation"
                icon="navigate-outline"
              />

              <MobileQuickLink
                label="Add Members"
                description="Manage your family members"
                path="/Container/Family_Head_Manage_Members"
                icon="person-add-outline"
              />
              <MobileQuickLink
                label="Join Group"
                description="Manage your family members"
                path="/Container/JoinGroup"
                icon="people-outline"
              />

              {/* ACCOUNT LINKS */}

              <View style={styles.menuDivider} />

              <Text style={styles.menuSectionLabel}>
                YOUR ACCOUNT
              </Text>

              {mounted && sessionUser ? (
                <View style={styles.userInfo}>
                  <View style={styles.userAvatar}>
                    <Text style={styles.avatarText}>
                      {(sessionUser.displayName || sessionUser.email || "U")
                        .charAt(0)
                        .toUpperCase()}
                    </Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.userName}>
                      {sessionUser.displayName || "User"}
                    </Text>

                    <Text style={styles.userEmail}>
                      {sessionUser.email}
                    </Text>
                  </View>
                </View>
              ) : null}

              <View style={styles.accountLinksRow}>
                <AccountLink
                  label="Login"
                  path="/Container/Login"
                  icon="log-in-outline"
                />

                <AccountLink
                  label="Signup"
                  path="/Container/Signup"
                  icon="person-add-outline"
                />

                <TouchableOpacity
                  onPress={() => handleNavigation("Logout", "/")}
                  style={styles.accountLink}
                >
                  <Ionicons
                    name="log-out-outline"
                    size={17}
                    color={colors.coral}
                  />

                  <Text style={styles.logoutText}>
                    Logout
                  </Text>
                </TouchableOpacity>
              </View>

              {/* MOBILE MENU FOOTER */}

              <View style={styles.menuFooter}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={16}
                  color={colors.teal}
                />

                <Text style={styles.menuFooterText}>
                  Your family. Your private space.
                </Text>
              </View>
            </View>
          )}

          {/* =====================================
              PAGE CONTENT
          ===================================== */}

          <View style={styles.content}>
            <Stack screenOptions={{ headerShown: false }} />
          </View>

          {/* =====================================
              MOBILE / TABLET BOTTOM NAVIGATION
          ===================================== */}

          {mounted && !isDesktop && (
            <View style={styles.bottomNavigation}>
              <BottomNavItem
                label="Home"
                path="/"
                icon="home-outline"
              />

              <BottomNavItem
                label="Create Group"
                path="/Container/CreateGroup"
                icon="people-outline"
              />

              <BottomNavItem
                label="Live"
                path="/Container/TrackLiveLocation"
                icon="navigate-outline"
              />

              <BottomNavItem
                label="Members"
                path="/Container/AddMembers"
                icon="person-add-outline"
              />
            </View>
          )}
        </>
      )}
    </SafeAreaView>
  );
}

// =====================================
// RESPONSIVE STYLES
// =====================================

function getStyles(colors, isDesktop, isTablet, isMobile) {
  const horizontalPadding = isDesktop
    ? 42
    : isTablet
      ? 27
      : 19;

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.cream,
    },

    // HEADER
    header: {
      minHeight: isDesktop ? 76 : isTablet ? 70 : 62,
      paddingHorizontal: horizontalPadding,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: colors.cream,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      zIndex: 10,
      elevation: 2,
    },

    brand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },

    brandMark: {
      width: 37,
      height: 37,
      borderRadius: 10,
      backgroundColor: colors.teal,
      justifyContent: "center",
      alignItems: "center",
    },

    brandName: {
      color: colors.dark,
      fontSize: isDesktop ? 24 : 22,
      fontWeight: "800",
      letterSpacing: -1,
    },

    brandAccent: {
      color: colors.teal,
    },

    brandCaption: {
      color: colors.muted,
      fontSize: 8,
      fontWeight: "700",
      letterSpacing: 1.4,
      marginTop: 1,
    },

    // DESKTOP NAVIGATION
    desktopNavigation: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
    },

    navLink: {
      minHeight: 42,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      borderRadius: 6,
      position: "relative",
    },

    activeNavLink: {
      backgroundColor: colors.paleTeal,
    },

    navLinkText: {
      color: colors.muted,
      fontSize: 12,
      fontWeight: "600",
    },

    activeNavLinkText: {
      color: colors.teal,
      fontWeight: "700",
    },

    activeIndicator: {
      position: "absolute",
      bottom: 0,
      left: 14,
      right: 14,
      height: 2,
      backgroundColor: colors.teal,
      borderRadius: 5,
    },

    // HEADER ACTIONS
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },

    loginButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      paddingHorizontal: 15,
      paddingVertical: 11,
      borderRadius: 10,
      backgroundColor: "#E8E1D6",
    },

    loginButtonText: {
      color: colors.charcoal,
      fontSize: 14,
      fontWeight: "600",
    },

    signupButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 17,
      paddingVertical: 11,
      borderRadius: 10,
      backgroundColor: colors.teal,
    },

    signupButtonText: {
      color: colors.white,
      fontSize: 14,
      fontWeight: "700",
    },
    // MENU BUTTON
    menuButton: {
      width: 40,
      height: 40,
      borderRadius: 5,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.white,
      justifyContent: "center",
      alignItems: "center",
    },

    menuButtonActive: {
      backgroundColor: colors.paleTeal,
      borderColor: colors.teal,
    },

    // MOBILE MENU
    mobileMenu: {
      backgroundColor: colors.light,
      paddingHorizontal: horizontalPadding,
      paddingTop: 20,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      zIndex: 9,
      maxHeight: "78%",
    },

    mobileMenuHeading: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 20,
    },

    menuEyebrow: {
      color: colors.coral,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1.5,
      marginBottom: 6,
    },

    menuTitle: {
      color: colors.dark,
      fontSize: isMobile ? 19 : 22,
      fontWeight: "700",
      letterSpacing: -0.5,
    },

    menuCloseButton: {
      width: 35,
      height: 35,
      backgroundColor: colors.cream,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
    },

    menuSectionLabel: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1.4,
      marginBottom: 12,
    },

    // LOGGED-IN USER INFORMATION
    userInfo: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.cream,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 7,
      padding: 11,
      gap: 11,
      marginBottom: 15,
    },

    userAvatar: {
      width: 39,
      height: 39,
      borderRadius: 22,
      backgroundColor: colors.teal,
      justifyContent: "center",
      alignItems: "center",
    },

    avatarText: {
      color: colors.white,
      fontSize: 16,
      fontWeight: "800",
    },

    userName: {
      color: colors.dark,
      fontSize: 13,
      fontWeight: "700",
    },

    userEmail: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 3,
    },

    mobileQuickLink: {
      minHeight: 60,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 9,
      paddingVertical: 8,
      gap: 12,
      borderRadius: 5,
      marginBottom: 4,
    },

    mobileQuickLinkActive: {
      backgroundColor: colors.paleTeal,
    },

    quickLinkIcon: {
      width: 37,
      height: 37,
      backgroundColor: colors.cream,
      borderRadius: 5,
      justifyContent: "center",
      alignItems: "center",
    },

    quickLinkIconActive: {
      backgroundColor: colors.teal,
    },

    quickLinkInfo: {
      flex: 1,
    },

    quickLinkTitle: {
      color: colors.dark,
      fontSize: 13,
      fontWeight: "700",
    },

    quickLinkTitleActive: {
      color: colors.teal,
    },

    quickLinkDescription: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 4,
    },

    menuDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 14,
    },

    accountLinksRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 20,
    },

    accountLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      paddingVertical: 8,
    },

    accountLinkText: {
      color: colors.dark,
      fontSize: 12,
      fontWeight: "600",
    },

    logoutText: {
      color: colors.coral,
      fontSize: 12,
      fontWeight: "600",
    },

    menuFooter: {
      backgroundColor: colors.paleTeal,
      padding: 12,
      borderRadius: 5,
      marginTop: 15,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },

    menuFooterText: {
      color: colors.dark,
      fontSize: 11,
      fontWeight: "500",
    },

    // PAGE CONTENT
    content: {
      flex: 1,
      minHeight: 0,
      backgroundColor: colors.light,
    },

    desktopScroll: {
      flex: 1,
    },

    desktopScrollContent: {
      flexDirection: "column",
    },

    desktopContent: {
      backgroundColor: colors.light,
    },

    // MOBILE BOTTOM NAVIGATION
    bottomNavigation: {
      minHeight: 64,
      backgroundColor: colors.white,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      paddingHorizontal: 4,
      paddingBottom: 2,
      elevation: 5,
    },

    bottomNavItem: {
      flex: 1,
      minWidth: 0,
      minHeight: 60,
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
    },

    bottomNavIcon: {
      width: 35,
      height: 30,
      borderRadius: 7,
      alignItems: "center",
      justifyContent: "center",
    },

    bottomNavIconActive: {
      backgroundColor: colors.teal,
    },

    bottomNavText: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "600",
    },

    bottomNavTextActive: {
      color: colors.teal,
      fontWeight: "800",
    },

    // DESKTOP FOOTER
    footer: {
      backgroundColor: colors.dark,
      paddingHorizontal: isDesktop ? 48 : 28,
      paddingTop: 27,
      paddingBottom: 0,
      flexShrink: 0,
    },

    footerTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 24,
      paddingBottom: 23,
    },

    footerBrandColumn: {
      flex: 1.25,
      maxWidth: 280,
    },

    footerBrand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
    },

    footerBrandMark: {
      width: 32,
      height: 32,
      backgroundColor: colors.teal,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },

    footerBrandName: {
      color: colors.white,
      fontSize: 21,
      fontWeight: "800",
      letterSpacing: -0.8,
    },

    footerDescription: {
      color: "#D0D5D0",
      fontSize: 11,
      lineHeight: 18,
      marginTop: 12,
      maxWidth: 250,
    },

    footerTrust: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      marginTop: 12,
    },

    footerTrustText: {
      color: "#D0D5D0",
      fontSize: 10,
    },

    footerColumn: {
      flex: 0.8,
      minWidth: 110,
      gap: 10,
    },

    footerHeading: {
      color: colors.coral,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.2,
      marginBottom: 3,
    },

    footerLink: {
      alignSelf: "flex-start",
      paddingVertical: 2,
    },

    footerLinkText: {
      color: "#D0D5D0",
      fontSize: 11,
    },

    footerCtaColumn: {
      flex: 1,
      maxWidth: 220,
    },

    footerCtaText: {
      color: "#D0D5D0",
      fontSize: 11,
      lineHeight: 18,
      marginTop: 7,
      marginBottom: 12,
    },

    footerCtaButton: {
      minHeight: 38,
      backgroundColor: colors.coral,
      borderRadius: 4,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },

    footerCtaButtonText: {
      color: colors.dark,
      fontSize: 11,
      fontWeight: "800",
    },

    footerBottom: {
      minHeight: 43,
      borderTopWidth: 1,
      borderTopColor: "#59615D",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 8,
    },

    copyright: {
      color: "#C6CCC6",
      fontSize: 10,
    },

    footerBottomTagline: {
      color: "#C6CCC6",
      fontSize: 10,
    },
  });
}
