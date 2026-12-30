# Delivery backend — preview only

Set on the Vercel **server**, not in Git or browser:
- SUPABASE_URL: project URL
- SUPABASE_PUBLISHABLE_KEY: publishable key (or legacy anon key)

Create the first manager in Supabase Authentication, then insert their actual auth.users UUID and name in delivery.profiles with role='admin', enabled=true. Do not enable public admin signup. Preview supports admin only; staff/courier permissions need separately designed policies/endpoints.

The private delivery schema, manager-specific row-level security policies, and authenticated public.delivery_backend RPC must exist. The RPC binds the actor to auth.uid() and checks the enabled admin profile. No service-role credential is required. Browser sends same-origin POST /api/delivery with a secure HttpOnly session cookie. Session expires within one hour; sign in again. Existing browser demo orders are not automatically imported. Legacy API secrets stored by the old preview should be rotated and removed from browser storage separately.

Carrier entries are disabled until an actual documented provider adapter is built and tested. Do not submit real shipment data or enter API secrets in the old demo. Needed: official iMile and Salla API documentation, auth and account settings, test credentials (server environment variables), provider-issued label retrieval and tracking webhook verification. External PDFs must remain unmodified; no local mock label for external carriers.

Local courier PDF uses original dukhoun-logo.png and rasterized Arabic text; thermal 100x150 mm or A4. Verify font, logo, pagination and actual print on target devices. No carrier barcode is generated for local PDFs. External label printing and polling are not implemented yet.

Deploy Preview only before production. Review residency requirements, create manager, configure environment, test login/authorization/CRUD and PDF on device, then test provider sandbox. Never merge to main before acceptance.
