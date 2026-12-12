import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import App from "./App";
import { ROUTE_META } from "./seoMeta";

beforeEach(() => {
  localStorage.clear();
  window.history.pushState({}, "", "/");
  delete window.plausible;
  window.scrollTo = jest.fn();
  global.fetch = jest.fn();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("all route titles are under 60 chars and meta descriptions are 120-155 chars", () => {
  Object.entries(ROUTE_META).forEach(([route, meta]) => {
    expect(meta.title.length).toBeLessThan(60);
    expect(meta.description.length).toBeGreaterThanOrEqual(120);
    expect(meta.description.length).toBeLessThanOrEqual(155);
  });
});

test("renders homepage with primary CTA and Accept/Reject cookie banner", () => {
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Neuro\s*Note/i);
  expect(screen.getAllByText(/Get Started/i).length).toBeGreaterThan(0);
  expect(screen.getByRole("button", { name: "Accept" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Reject" })).toBeInTheDocument();
});

test("renders custom 404 page for unknown paths with links back to homepage and main sections", () => {
  window.history.pushState({}, "", "/this-page-does-not-exist");
  render(<App />);
  expect(screen.getByRole("heading", { name: /Page Not Found/i })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Homepage" })).toHaveAttribute("href", "/");
  expect(screen.getByRole("link", { name: "Create Account" })).toHaveAttribute("href", "/signup");
  expect(screen.getByRole("link", { name: "Sign In" })).toHaveAttribute("href", "/login");
  expect(screen.getByRole("link", { name: "Contact Support" })).toHaveAttribute("href", "/contact");
});

test("Plausible does not fire when rejected, and fires on pageview + contact form submit when accepted", async () => {
  global.fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      success: true,
      message: "Message sent to thechhavi13@gmail.com",
    }),
  });

  render(<App />);

  // Reject first — plausible should not record events
  fireEvent.click(screen.getByRole("button", { name: "Reject" }));
  expect(localStorage.getItem("nn_cookie_consent")).toBe("rejected");
  expect(window.plausible).toBeUndefined();

  // Re-open preferences and Accept
  fireEvent.click(screen.getByRole("button", { name: "Cookie Preferences" }));
  const spy = jest.fn();
  window.plausible = spy;
  fireEvent.click(screen.getByRole("button", { name: "Accept" }));

  expect(localStorage.getItem("nn_cookie_consent")).toBe("accepted");
  expect(spy).toHaveBeenCalledWith(
    "pageview",
    expect.objectContaining({ u: expect.stringContaining("/") })
  );

  // Navigate to Contact page
  spy.mockClear();
  fireEvent.click(screen.getAllByRole("link", { name: "Contact" })[0]);
  expect(document.title).toBe(ROUTE_META["/contact"].title);
  expect(spy).toHaveBeenCalledWith(
    "pageview",
    expect.objectContaining({ u: expect.stringContaining("/contact") })
  );

  // Fill and submit contact form
  fireEvent.change(screen.getByLabelText("Your Name"), {
    target: { value: "Aarav" },
  });
  fireEvent.change(screen.getByLabelText("Email Address"), {
    target: { value: "aarav@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Message"), {
    target: { value: "Testing the contact route submission flow." },
  });

  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));

  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: /Message Received!/i })
    ).toBeInTheDocument();
  });

  expect(spy).toHaveBeenCalledWith("Form Submit", {
    props: { form: "contact" },
  });
  expect(window.location.pathname).toBe("/thank-you");
});

test("signup has zero preselected consent checkboxes and enforces guardian fields for minors", () => {
  window.history.pushState({}, "", "/signup");
  render(<App />);

  const checkboxes = screen.getAllByRole("checkbox");
  expect(checkboxes.length).toBe(3);
  checkboxes.forEach((cb) => expect(cb).not.toBeChecked());

  fireEvent.change(screen.getByLabelText(/Age Confirmation/i), {
    target: { value: "minor_under_18" },
  });
  expect(screen.getByLabelText(/Parent \/ Guardian Full Name/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/Parent \/ Guardian Email/i)).toBeInTheDocument();
});

test("non-admin users are blocked from Admin Privacy Dashboard UI", () => {
  window.history.pushState({}, "", "/admin-privacy");
  render(<App />);
  expect(
    screen.getByRole("heading", { name: /Administrator Access Required/i })
  ).toBeInTheDocument();
});

