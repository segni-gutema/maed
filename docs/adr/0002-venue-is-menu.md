# The venue is the menu

One venue has one menu, and the menu is not a separate entity. Categories belong directly to the venue and items to categories. This keeps the pilot model small and makes a future multi-menu model additive: introduce a menu table, backfill one row per venue, and add `category.menu_id` without changing existing venues.
