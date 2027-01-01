import { Ionicons } from "@expo/vector-icons";
import { Slot, Stack, usePathname, useRouter } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
// import FlashMessage from "react-native-flash-message";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth } from "./context/firebase";
import { logoutUser } from "./context/logout";


import * as Notifications from "expo-notifications"
import "../global.css";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  }),
});
export default function Layout() {

  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();

  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const desktopScrollRef = useRef(null);


  //notification
  useEffect(() => {
    const setupNotifications = async () => {
      if (Platform.OS === "web") {
        if (!("Notification" in window)) {
          console.log("Browser notifications are not supported");
          return;
        }

        const permission = await Notification.requestPermission();
        console.log("Web notification permission:", permission);
        return;
      }

      const { status } = await Notifications.requestPermissionsAsync();
      // Alert.alert("Notification permission:", status);
      if (!status) {
        Alert.alert("Notification permission:", status);
        return;
      }
    };

    setupNotifications();
  }, []);

  const requestNotificationPermission = async () => {
    try {
      if (Platform.OS === "web") {
        if (!("Notification" in window)) {
          alert("Browser notifications are not supported.");
          return;
        }

        const permission = await Notification.requestPermission();

        if (permission === "granted") {
          alert("Notifications enabled successfully!");
        } else {
          alert("Notification permission denied.");
        }

        return;
      }

      const { status } = await Notifications.requestPermissionsAsync();

      if (status === "granted") {
        Alert.alert("Success", "Notifications enabled successfully!");
      } else {
        Alert.alert("Permission Denied", "Please enable notifications in settings.");
      }
    } catch (error) {
      console.log("Notification permission error:", error);
    }
  };

  const triggerNotification = async () => {
    // WEB
    if (Platform.OS === "web") {
      if (!("Notification" in window)) {
        alert("Browser notifications are not supported.");
        return;
      }

      let permission = Notification.permission;

      if (permission === "default") {
        permission = await Notification.requestPermission();
      }

      if (permission !== "granted") {
        alert("Please allow browser notifications.");
        return;
      }

      new Notification("Jai Durga Mata", {
        body: "Jai Kankai Mata",
        icon: "/favicon.ico",
      });

      return;
    }

    const { status } = await Notifications.getPermissionsAsync();

    if (status !== "granted") {
      Alert.alert("Permission denied");
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Jai Durga Mata",
        body: "Jai Kankai Mata",
        sound: "default",
      },
      trigger: null,
    });
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  const [sessionUser, setSessionUser] = useState(null);

  const userName =
    sessionUser?.displayName || sessionUser?.email?.split("@")[0] || "User";
  const userEmail = sessionUser?.email || "";
  const userInitial = userName.charAt(0).toUpperCase();

  const isDesktop = mounted && width >= 1000;
  const isTablet = mounted && width >= 650 && width < 1000;
  const isMobile = !mounted || width < 650;

  useEffect(() => {
    if (isDesktop) {
      desktopScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [pathname, isDesktop]);

  // Exact Palette: #EFE8DD | #76ABAE | #303841 | #FF5722
  const colors = {
    cream: "#EFE8DD",
    teal: "#76ABAE",
    dark: "#303841",
    accent: "#FF5722",
    muted: "#6B7280",
    border: "#DDD4C6",
    white: "#FFFFFF",
    light: "#F8F5F0",
    paleTeal: "#E2EFEF",
    paleAccent: "#FFEBE5",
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
        Alert.alert("Error", "Something went wrong while logging out.");
      }
      return;
    }

    router.push(path);
  };

  // --------------------------------
  // DESKTOP NAV LINK
  // --------------------------------
  const NavLink = ({ label, path, icon, activeIcon }) => {
    const active = isActive(path);
    return (
      <TouchableOpacity
        onPress={() => navigate(path)}
        activeOpacity={0.75}
        style={[styles.navLink, active && styles.activeNavLink]}
      >
        <Ionicons
          name={active ? activeIcon : icon}
          size={16}
          color={active ? colors.white : colors.dark}
        />
        <Text
          style={[
            styles.navLinkText,
            active && styles.activeNavLinkText,
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  // --------------------------------
  // MOBILE QUICK LINK
  // --------------------------------
  const MobileQuickLink = ({ label, description, path, icon, activeIcon }) => {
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
            name={active ? activeIcon : icon}
            size={19}
            color={active ? colors.white : colors.dark}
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
          size={16}
          color={active ? colors.teal : colors.muted}
        />
      </TouchableOpacity>
    );
  };

  // --------------------------------
  // MOBILE BOTTOM NAV ITEM
  // --------------------------------
  const BottomNavItem = ({ label, path, icon, activeIcon }) => {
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
            name={active ? activeIcon : icon}
            size={20}
            color={active ? colors.white : colors.dark}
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

  const headerSection = (
    <View style={styles.header}>
      {/* BRAND */}
      <TouchableOpacity
        onPress={() => navigate("/")}
        activeOpacity={0.8}
        style={styles.brand}
      >
        <View style={styles.brandMark}>
          <Ionicons name="navigate" size={19} color={colors.white} />
        </View>
        <View>
          <Text style={styles.brandName}>
            geo<Text style={styles.brandAccent}>map</Text>
            <Text style={styles.brandDot}>.</Text>
          </Text>
          {isDesktop && (
            <Text style={styles.brandCaption}>
              FAMILY CONNECTION
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {/* DESKTOP NAVIGATION PILL */}
      {mounted && isDesktop && (
        <View style={styles.desktopNavigation}>
          <NavLink
            label="Home"
            path="/"
            icon="home-outline"
            activeIcon="home"
          />
          <NavLink
            label="Create Group"
            path="/Container/CreateGroup"
            icon="add-circle-outline"
            activeIcon="add-circle"
          />
          <NavLink
            label="Live Map"
            path="/Container/Mobile/Screens/Home"
            icon="navigate-outline"
            activeIcon="navigate"
          />
          <NavLink
            label="Location History"
            path="/Container/Mobile/Screens/RouteTrackingScreen"
            icon="navigate-outline"
            activeIcon="navigate"
          />
          <NavLink
            label="Members"
            path="/Container/Family_Head_Manage_Members"
            icon="people-outline"
            activeIcon="people"
          />
          <NavLink
            label="Join Group"
            path="/Container/JoinGroup"
            icon="enter-outline"
            activeIcon="enter"
          />
          <TouchableOpacity onPress={requestNotificationPermission}>
            <Text>Enable Toggle Notifications</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={triggerNotification}>
            <Text>Test Notifications</Text>
          </TouchableOpacity>

        </View>
      )}

      {/* DESKTOP ACCOUNT ACTIONS */}
      {mounted && isDesktop && (
        <View style={styles.headerActions}>
          {sessionUser ? (
            <>
              <TouchableOpacity onPress={() => navigate("/Container/User_Profile")}>
                <View style={styles.desktopUserPill}>
                  <View style={styles.desktopAvatar}>
                    <Text style={styles.desktopAvatarText}>
                      {userInitial}
                    </Text>
                  </View>
                  <Text
                    style={styles.desktopUserName}
                    numberOfLines={1}
                  >
                    {userName}
                  </Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleNavigation("Logout", "/")}
                activeOpacity={0.8}
                style={styles.logoutButton}
              >
                <Ionicons
                  name="log-out-outline"
                  size={17}
                  color={colors.white}
                />
                <Text style={styles.logoutButtonText}>
                  Logout
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                onPress={() =>
                  handleNavigation("Login", "/Container/Login")
                }
                style={styles.loginButton}
                activeOpacity={0.75}
              >
                <Text style={styles.loginButtonText}>
                  Log in
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() =>
                  handleNavigation(
                    "Signup",
                    "/Container/Signup"
                  )
                }
                style={styles.signupButton}
                activeOpacity={0.85}
              >
                <Text style={styles.signupButtonText}>
                  Get started
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={16}
                  color={colors.white}
                />
              </TouchableOpacity>
            </>
          )}
        </View>
      )}

      {/* TABLET / MOBILE RIGHT ACTIONS */}
      {mounted && !isDesktop && (
        <View style={styles.mobileHeaderRight}>
          {sessionUser && (
            <TouchableOpacity onPress={() => navigate("/Container/User_Profile")}>
              <View style={styles.mobileHeaderAvatar}>
                <Text style={styles.mobileHeaderAvatarText}>
                  {userInitial}
                </Text>
              </View>
            </TouchableOpacity>
          )}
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
              size={22}
              color={menuOpen ? colors.white : colors.dark}
            />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const footerSection = (
    <View style={styles.footer}>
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
              geo<Text style={styles.brandAccent}>map</Text>
              <Text style={styles.brandDot}>.</Text>
            </Text>
          </TouchableOpacity>
          <Text style={styles.footerDescription}>
            A simpler way to stay connected with the people who
            matter most.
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

        <View style={styles.footerColumn}>
          <Text style={styles.footerHeading}>QUICK LINKS</Text>
          <TouchableOpacity
            onPress={() => navigate("/")}
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigate("/Container/CreateGroup")}
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>
              Create Family Group
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigate("/Container/TrackLiveLocation")}
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>Live Location</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() =>
              navigate("/Container/Family_Head_Manage_Members")
            }
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>
              Manage Members
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footerColumn}>
          <Text style={styles.footerHeading}>YOUR ACCOUNT</Text>
          <TouchableOpacity
            onPress={() => navigate("/Container/Login")}
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>Login</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigate("/Container/Signup")}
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
            <Text style={styles.footerLinkText}>Logout</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footerCtaColumn}>
          <Text style={styles.footerHeading}>
            START WITH YOUR FAMILY
          </Text>
          <Text style={styles.footerCtaText}>
            Bring your family together in one private space.
          </Text>
          <TouchableOpacity
            onPress={() => navigate("/Container/CreateGroup")}
            activeOpacity={0.85}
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
      <StatusBar barStyle="dark-content" backgroundColor={colors.cream} />

      {mounted && isDesktop ? (
        <ScrollView
          ref={desktopScrollRef}
          style={styles.desktopScroll}
          contentContainerStyle={styles.desktopScrollContent}
        >
          {headerSection}
          <View style={styles.desktopContent}>
            <Slot />
          </View>
          {footerSection}
        </ScrollView>
      ) : (
        <>
          {headerSection}

          {/* TABLET / MOBILE DROPDOWN MENU */}
          {mounted && !isDesktop && menuOpen && (
            <ScrollView
              style={styles.mobileMenu}
              contentContainerStyle={styles.mobileMenuContent}
              showsVerticalScrollIndicator={false}
            >
              {sessionUser && (
                <TouchableOpacity onPress={() => navigate("/Container/User_Profile")}>
                  <View style={styles.userInfo}>
                    <View style={styles.userAvatar}>
                      <Text style={styles.avatarText}>
                        {userInitial}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.userName}>
                        {userName}
                      </Text>
                      <Text style={styles.userEmail}>
                        {userEmail}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}

              <Text style={styles.menuSectionLabel}>
                NAVIGATION
              </Text>

              <MobileQuickLink
                label="Home"
                description="Your GeoMap dashboard"
                path="/"
                icon="home-outline"
                activeIcon="home"
              />
              <MobileQuickLink
                label="Create Group"
                description="Create and manage your family space"
                path="/Container/CreateGroup"
                icon="add-circle-outline"
                activeIcon="add-circle"
              />
              <MobileQuickLink
                label="Live Location"
                description="View your family's real-time location"
                path="/Container/Mobile/Screens/Home"
                icon="navigate-outline"
                activeIcon="navigate"
              />
              <MobileQuickLink
                label="Manage Members"
                description="Add or update family roles"
                path="/Container/Family_Head_Manage_Members"
                icon="people-outline"
                activeIcon="people"
              />
              <MobileQuickLink
                label="Join Group"
                description="Enter a Group ID to join a family"
                path="/Container/JoinGroup"
                icon="enter-outline"
                activeIcon="enter"
              />
              <TouchableOpacity onPress={triggerNotification}>
                <Text>Test Notifications</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={requestNotificationPermission}>
                <Text>Enable Notifications</Text>
              </TouchableOpacity>
              <View style={styles.menuDivider} />

              <View style={styles.mobileAuthRow}>
                {sessionUser ? (
                  <TouchableOpacity
                    onPress={() =>
                      handleNavigation("Logout", "/")
                    }
                    style={styles.mobileLogoutBtn}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="log-out-outline"
                      size={18}
                      color={colors.white}
                    />
                    <Text style={styles.mobileLogoutText}>
                      Logout
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    <TouchableOpacity
                      onPress={() =>
                        handleNavigation(
                          "Login",
                          "/Container/Login"
                        )
                      }
                      style={styles.mobileLoginBtn}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={styles.mobileLoginText}
                      >
                        Log in
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        handleNavigation(
                          "Signup",
                          "/Container/Signup"
                        )
                      }
                      style={styles.mobileSignupBtn}
                      activeOpacity={0.85}
                    >
                      <Text
                        style={styles.mobileSignupText}
                      >
                        Get started
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </ScrollView>
          )}

          {/* PAGE CONTENT */}
          <View style={styles.content}>
            <Stack screenOptions={{ headerShown: false }} />
          </View>

          {/* MOBILE / TABLET BOTTOM NAVIGATION */}
          {mounted && !isDesktop && (
            <View style={styles.bottomNavigation}>
              <BottomNavItem
                label="Home"
                path="/"
                icon="home-outline"
                activeIcon="home"
              />
              <BottomNavItem
                label="Create"
                path="/Container/CreateGroup"
                icon="add-circle-outline"
                activeIcon="add-circle"
              />
              <BottomNavItem
                label="Live"
                path="/Container/Mobile/Screens/Home"
                icon="navigate-outline"
                activeIcon="navigate"
              />
              <BottomNavItem
                label="Location History"
                path="/Container/Mobile/Screens/RouteTrackingScreen"
                icon="navigate-outline"
                activeIcon="navigate"
              />
              <BottomNavItem
                label="Members"
                path="/Container/Family_Head_Manage_Members"
                icon="people-outline"
                activeIcon="people"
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
  const horizontalPadding = isDesktop ? 40 : isTablet ? 24 : 16;

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.cream,
    },

    // HEADER
    header: {
      minHeight: isDesktop ? 76 : isTablet ? 68 : 62,
      paddingHorizontal: horizontalPadding,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: colors.cream,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      zIndex: 20,
      elevation: 3,
    },
    brand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    brandMark: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.teal,
      justifyContent: "center",
      alignItems: "center",
    },
    brandName: {
      color: colors.dark,
      fontSize: isDesktop ? 23 : 21,
      fontWeight: "800",
      letterSpacing: -0.8,
    },
    brandAccent: {
      color: colors.teal,
    },
    brandDot: {
      color: colors.accent,
    },
    brandCaption: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "700",
      letterSpacing: 1.4,
      marginTop: 1,
    },

    // DESKTOP NAVIGATION PILL
    desktopNavigation: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.light,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 4,
      borderRadius: 14,
      gap: 4,
    },
    navLink: {
      height: 38,
      paddingHorizontal: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      borderRadius: 10,
    },
    activeNavLink: {
      backgroundColor: colors.dark,
    },
    navLinkText: {
      color: colors.dark,
      fontSize: 13,
      fontWeight: "600",
    },
    activeNavLinkText: {
      color: colors.white,
      fontWeight: "700",
    },

    // DESKTOP HEADER ACTIONS
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    desktopUserPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.light,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 5,
      paddingLeft: 6,
      paddingRight: 12,
      borderRadius: 999,
      maxWidth: 160,
    },
    desktopAvatar: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.teal,
      justifyContent: "center",
      alignItems: "center",
    },
    desktopAvatarText: {
      color: colors.white,
      fontSize: 13,
      fontWeight: "800",
    },
    desktopUserName: {
      color: colors.dark,
      fontSize: 13,
      fontWeight: "700",
    },
    loginButton: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.light,
    },
    loginButtonText: {
      color: colors.dark,
      fontSize: 13,
      fontWeight: "700",
    },
    signupButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
      backgroundColor: colors.accent,
    },
    signupButtonText: {
      color: colors.white,
      fontSize: 13,
      fontWeight: "700",
    },
    logoutButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 10,
      backgroundColor: colors.accent,
    },
    logoutButtonText: {
      color: colors.white,
      fontSize: 13,
      fontWeight: "700",
    },

    // MOBILE HEADER RIGHT
    mobileHeaderRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    mobileHeaderAvatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.teal,
      justifyContent: "center",
      alignItems: "center",
    },
    mobileHeaderAvatarText: {
      color: colors.white,
      fontSize: 14,
      fontWeight: "800",
    },
    menuButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.light,
      justifyContent: "center",
      alignItems: "center",
    },
    menuButtonActive: {
      backgroundColor: colors.dark,
      borderColor: colors.dark,
    },

    // MOBILE MENU
    mobileMenu: {
      backgroundColor: colors.light,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,

      zIndex: 15,
      maxHeight: "60%",
    },
    mobileMenuContent: {
      paddingHorizontal: horizontalPadding,
      paddingTop: 26,
      paddingBottom: 0,
    },
    menuSectionLabel: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.3,
      marginBottom: 10,
    },
    userInfo: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.cream,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 12,
      gap: 12,
      marginBottom: 16,
    },
    userAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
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
      fontSize: 14,
      fontWeight: "700",
    },
    userEmail: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 2,
    },
    mobileQuickLink: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 10,
      paddingVertical: 10,
      gap: 12,
      borderRadius: 12,
      marginBottom: 6,
    },
    mobileQuickLinkActive: {
      backgroundColor: colors.paleTeal,
    },
    quickLinkIcon: {
      width: 38,
      height: 38,
      backgroundColor: colors.cream,
      borderRadius: 10,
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
      fontSize: 14,
      fontWeight: "700",
    },
    quickLinkTitleActive: {
      color: colors.dark,
    },
    quickLinkDescription: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 2,
    },
    menuDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 14,
    },
    mobileAuthRow: {
      flexDirection: "row",
      gap: 10,
    },
    mobileLoginBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.cream,
      alignItems: "center",
    },
    mobileLoginText: {
      color: colors.dark,
      fontSize: 14,
      fontWeight: "700",
    },
    mobileSignupBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 10,
      backgroundColor: colors.accent,
      alignItems: "center",
    },
    mobileSignupText: {
      color: colors.white,
      fontSize: 14,
      fontWeight: "700",
    },
    mobileLogoutBtn: {
      flex: 1,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
      paddingVertical: 12,
      borderRadius: 10,
      backgroundColor: colors.accent,
    },
    mobileLogoutText: {
      color: colors.white,
      fontSize: 14,
      fontWeight: "700",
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
      minHeight: 68,
      backgroundColor: colors.cream,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      paddingHorizontal: 8,
      paddingVertical: 6,
      elevation: 8,
    },
    bottomNavItem: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
    },
    bottomNavIcon: {
      width: 44,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
    },
    bottomNavIconActive: {
      backgroundColor: colors.teal,
    },
    bottomNavText: {
      color: colors.dark,
      fontSize: 10,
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
      paddingTop: 32,
      paddingBottom: 0,
      flexShrink: 0,
    },
    footerTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 24,
      paddingBottom: 24,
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
      borderRadius: 9,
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
      fontSize: 12,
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
      fontSize: 11,
    },
    footerColumn: {
      flex: 0.8,
      minWidth: 110,
      gap: 10,
    },
    footerHeading: {
      color: colors.accent,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.2,
      marginBottom: 4,
    },
    footerLink: {
      alignSelf: "flex-start",
      paddingVertical: 2,
    },
    footerLinkText: {
      color: "#E2E6E2",
      fontSize: 12,
    },
    footerCtaColumn: {
      flex: 1,
      maxWidth: 220,
    },
    footerCtaText: {
      color: "#D0D5D0",
      fontSize: 12,
      lineHeight: 18,
      marginTop: 6,
      marginBottom: 14,
    },
    footerCtaButton: {
      minHeight: 40,
      backgroundColor: colors.accent,
      borderRadius: 10,
      paddingHorizontal: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    footerCtaButtonText: {
      color: colors.white,
      fontSize: 12,
      fontWeight: "800",
    },
    footerBottom: {
      minHeight: 46,
      borderTopWidth: 1,
      borderTopColor: "#46505B",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 8,
    },
    copyright: {
      color: "#B8C0C8",
      fontSize: 11,
    },
    footerBottomTagline: {
      color: "#B8C0C8",
      fontSize: 11,
    },
  });
}