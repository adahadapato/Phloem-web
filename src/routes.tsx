/**
 * Every address on the website, in one place.
 * Pages load only when opened (React Router's `lazy`), so the first visit stays small. Each page file has a
 * default export.
 * Routes marked TEMPORARY show "Coming soon" (with `handle.title`) until their real page is built. Phase 1 order:
 * Home, Explore and shops, Log in / Sign up / Confirm email / Reset password, Basket / Checkout / My orders, Track.
 */
import type { ComponentType } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'
import { PageShell } from './components/layout/PageShell'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { SellerRoute } from './components/layout/SellerRoute'

/** Loads a page file only when its address is opened. */
const page = (load: () => Promise<{ default: ComponentType }>): Pick<RouteObject, 'lazy'> => ({
  lazy: async () => ({ Component: (await load()).default }),
})

export const router = createBrowserRouter([
  {
    element: <PageShell />,
    children: [
      { index: true, ...page(() => import('./pages/home/HomePage')) },
      { path: 'about', ...page(() => import('./pages/about/AboutPage')) },
      { path: 'terms', handle: { legal: 'Terms' }, ...page(() => import('./pages/about/LegalPage')) },
      { path: 'privacy', handle: { legal: 'Privacy' }, ...page(() => import('./pages/about/LegalPage')) },
      { path: 'help', handle: { legal: 'Help' }, ...page(() => import('./pages/about/LegalPage')) },
      { path: 'contact', ...page(() => import('./pages/about/ContactPage')) },
      { path: 'explore', ...page(() => import('./pages/explore/FoodListingPage')) },
      { path: 'shops', ...page(() => import('./pages/explore/ShopsPage')) },
      { path: 'shops/:shopId', ...page(() => import('./pages/explore/ShopPage')) },

      { path: 'login', ...page(() => import('./pages/auth/LoginPage')) },
      { path: 'register', ...page(() => import('./pages/auth/RegisterPage')) },
      { path: 'confirm-email', ...page(() => import('./pages/auth/ConfirmEmailPage')) },
      { path: 'reset-password', ...page(() => import('./pages/auth/ResetPasswordPage')) },

      { path: 'cart', ...page(() => import('./pages/orders/CartPage')) },

      { path: 'track', ...page(() => import('./pages/shipping/TrackPage')) },
      { path: 'track/:trackingNumber', ...page(() => import('./pages/shipping/TrackPage')) },
      { path: 'send-parcel', ...page(() => import('./pages/shipping/SendParcelPage')) },

      { path: 'sell', ...page(() => import('./pages/seller/BecomeSellerPage')) },

      // Signed-in only
      {
        element: <ProtectedRoute />,
        children: [
          { path: 'checkout', ...page(() => import('./pages/orders/CheckoutPage')) },
          { path: 'orders', ...page(() => import('./pages/orders/OrdersPage')) },
          { path: 'orders/:orderNumber', ...page(() => import('./pages/orders/OrderDetailsPage')) },
          { path: 'messages', ...page(() => import('./pages/messages/MessagesPage')) },
          { path: 'shipments', ...page(() => import('./pages/shipping/ShipmentsPage')) },
          { path: 'shipments/:trackingNumber', ...page(() => import('./pages/shipping/ShipmentDetailsPage')) },
          { path: 'account', ...page(() => import('./pages/account/AccountPage')) },
          { path: 'account/edit', ...page(() => import('./pages/account/EditProfilePage')) },
          { path: 'account/addresses', ...page(() => import('./pages/account/AddressesPage')) },
          { path: 'account/notifications', ...page(() => import('./pages/account/NotificationsPage')) },
          { path: 'account/password', ...page(() => import('./pages/account/ChangePasswordPage')) },
          { path: 'account/two-factor', ...page(() => import('./pages/account/TwoFactorPage')) },
          { path: 'deliveries', ...page(() => import('./pages/deliveries/MyDeliveriesPage')) },

          // The seller area: people with a shop (others are sent to /sell)
          {
            element: <SellerRoute />,
            children: [
              { path: 'seller', ...page(() => import('./pages/seller/SellerDashboardPage')) },
              { path: 'seller/orders', ...page(() => import('./pages/seller/ShopOrdersPage')) },
              { path: 'seller/dishes', ...page(() => import('./pages/seller/MyDishesPage')) },
              { path: 'seller/dishes/new', ...page(() => import('./pages/seller/DishEditorPage')) },
              { path: 'seller/dishes/:dishId', ...page(() => import('./pages/seller/DishEditorPage')) },
              { path: 'seller/settings', ...page(() => import('./pages/seller/ShopSettingsPage')) },
            ],
          },
        ],
      },

      // Owners and staff (anyone the backend gave a staff permission); others are sent Home. Each page inside is
      // checked against the person's permissions by AdminLayout (see pages/admin/adminAccess.ts).
      {
        element: <ProtectedRoute staff />,
        children: [
          {
            path: 'admin',
            ...page(() => import('./pages/admin/AdminLayout')),
            children: [
              { index: true, ...page(() => import('./pages/admin/AdminOverviewPage')) },
              { path: 'shops', ...page(() => import('./pages/admin/shops/AdminShopsPage')) },
              { path: 'shops/:shopId', ...page(() => import('./pages/admin/shops/AdminShopPage')) },
              { path: 'orders', ...page(() => import('./pages/admin/orders/AdminOrdersPage')) },
              { path: 'orders/:orderNumber', ...page(() => import('./pages/admin/orders/AdminOrderPage')) },
              { path: 'users', ...page(() => import('./pages/admin/users/AdminUsersPage')) },
              { path: 'staff', ...page(() => import('./pages/admin/staff/AdminStaffPage')) },
              { path: 'staff/roles', ...page(() => import('./pages/admin/staff/AdminJobRolesPage')) },
              { path: 'audit', ...page(() => import('./pages/admin/staff/AdminAuditPage')) },
              { path: 'ai', ...page(() => import('./pages/admin/ai/AdminAiPage')) },
              { path: 'ai/calls', ...page(() => import('./pages/admin/ai/AdminAiCallsPage')) },
              { path: 'seo', ...page(() => import('./pages/admin/seo/AdminSeoPage')) },
              { path: 'moderation', ...page(() => import('./pages/admin/moderation/AdminModerationPage')) },
              { path: 'reviews', ...page(() => import('./pages/admin/reviews/AdminReviewsPage')) },
              { path: 'couriers', ...page(() => import('./pages/admin/couriers/AdminCouriersPage')) },
              { path: 'couriers/vehicles/:id', ...page(() => import('./pages/admin/couriers/AdminCourierVehiclePage')) },
              { path: 'couriers/:id', ...page(() => import('./pages/admin/couriers/AdminCourierPage')) },
              { path: 'chats', ...page(() => import('./pages/admin/chats/AdminChatsPage')) },
              { path: 'chats/:orderNumber', ...page(() => import('./pages/admin/chats/AdminChatPage')) },
              { path: 'approvals', ...page(() => import('./pages/admin/staff/AdminApprovalsPage')) },
              { path: 'dishes', ...page(() => import('./pages/admin/dishes/AdminDishesPage')) },
              { path: 'pricing', ...page(() => import('./pages/admin/pricing/AdminPricingPage')) },
              { path: 'shipping', ...page(() => import('./pages/admin/shipping/AdminRoutesPage')) },
              { path: 'shipping/parcels', ...page(() => import('./pages/admin/shipping/AdminParcelsPage')) },
              { path: 'shipping/parcels/:trackingNumber', ...page(() => import('./pages/admin/shipping/AdminParcelPage')) },
              { path: 'shipping/rules', ...page(() => import('./pages/admin/shipping/AdminParcelRulesPage')) },
              { path: 'shipping/zones', ...page(() => import('./pages/admin/shipping/AdminZonesPage')) },
              { path: 'texts', ...page(() => import('./pages/admin/texts/AdminTextsPage')) },
              { path: 'messages', ...page(() => import('./pages/admin/messages/AdminMessagesPage')) },
            ],
          },
        ],
      },

      { path: '*', ...page(() => import('./pages/about/NotFoundPage')) },
    ],
  },
])
