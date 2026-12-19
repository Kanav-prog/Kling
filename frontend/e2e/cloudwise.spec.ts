import { expect, test } from "@playwright/test";

test.describe("KLING Real-Browser End-to-End Suite", () => {
  test("1. Public KLING marketing website (/): hero, Bento features, workflow, and workspace entry", async ({
    page,
  }) => {
    await page.goto("/");

    const marketingNav = page.getByRole("navigation", { name: "Marketing navigation" });
    await expect(marketingNav.getByRole("link", { name: "Home" })).toBeVisible();
    await expect(marketingNav.getByRole("link", { name: "Platform" })).toBeVisible();
    await expect(marketingNav.getByRole("link", { name: "Features" })).toBeVisible();
    await expect(marketingNav.getByRole("link", { name: "How it works" })).toBeVisible();

    await expect(
      page.getByRole("heading", { name: /Your cloud\.\s*Under control\./i })
    ).toBeVisible();
    await expect(
      page.getByText(
        "Understand infrastructure costs, predict scaling requirements, and discover smarter ways to run your cloud."
      )
    ).toBeVisible();

    // Verify all five Bento feature cards render
    await expect(
      page.getByRole("heading", { name: "Intelligent Cloud Architecture" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Elasticity Simulation" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Repository Intelligence" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Infrastructure Optimization" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Scenario Management" })
    ).toBeVisible();

    // Navigate from Hero primary CTA into Application Workspace Overview
    await page.getByRole("link", { name: /Explore KLING/i }).first().click();
    await expect(page).toHaveURL(/\/overview/);
    await expect(
      page.getByRole("heading", { name: "Infrastructure Telemetry & Cost Overview" })
    ).toBeVisible();
  });

  test("2. Workspace Overview (/overview): telemetry, live PostgreSQL health, analytics, and Recharts rendering", async ({
    page,
  }) => {
    await page.goto("/overview");

    await expect(page.getByText("FastAPI Engine Online")).toBeVisible();
    await expect(page.getByText("PostgreSQL Connected")).toBeVisible();
    await expect(page.getByRole("main").getByText("Problem #2")).toBeVisible();
    await expect(page.getByText("Five-Model Reference Cost Benchmark")).toBeVisible();
    await expect(page.getByText("Over-Provisioning & Hybrid Arbitrage")).toBeVisible();
    await expect(page.getByRole("cell", { name: "IaaS Small" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Managed PaaS" })).toBeVisible();

    const chartSvg = page
      .locator(".recharts-responsive-container svg.recharts-surface")
      .first();
    await expect(chartSvg).toBeVisible();
    const box = await chartSvg.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(150);
    expect(box?.height ?? 0).toBeGreaterThan(120);
  });

  test("3. Cloud Architect workload submission, OS-control constraint disqualification, and charts", async ({
    page,
  }) => {
    await page.goto("/architect");

    await expect(page.getByText("Recommended Service Model")).toBeVisible();

    // Update Active Users and toggle OS / Kernel Control Required ON
    const numberInputs = page.locator('input[type="number"]');
    await numberInputs.nth(0).fill("450");
    await numberInputs.nth(1).fill("300");
    await numberInputs.nth(2).fill("90");

    await page.getByRole("switch", { name: /OS \/ Kernel Control Required/i }).click();
    await page.getByRole("button", { name: /Evaluate Architecture & Monthly Cost/i }).click();

    // Verify Turnkey SaaS and Managed PaaS are disqualified in the Governance panel
    await expect(
      page.getByText(/Workload requires OS\/kernel-level control/i)
    ).toBeVisible();
    await expect(
      page.getByText(/Managed PaaS abstracts the underlying host OS/i)
    ).toBeVisible();

    // Verify both Cost BarChart and 36-Month Break-Even LineChart containers rendered
    await expect(page.locator(".recharts-responsive-container")).toHaveCount(2);
  });

  test("4. Elasticity Lab 24-hour simulation, Fixed-vs-Elastic waste comparison, and charts", async ({
    page,
  }) => {
    await page.goto("/elasticity");

    await expect(page.getByText("Fixed Peak Fleet vs. Elastic Auto-Scaling")).toBeVisible();

    // Confirm official PS-02 defaults on initial page load: 70% util, min 1 instance, 1h scale-up delay
    const numInputs = page.locator('input[type="number"]');
    await expect(numInputs.nth(0)).toHaveValue("70");
    await expect(numInputs.nth(1)).toHaveValue("1");
    await expect(numInputs.nth(2)).toHaveValue("1");

    // Optionally test 2-hour delay override, then verify Official PS-02 Defaults button restores 1h
    await page.locator("select").first().selectOption("iaas_small");
    await numInputs.nth(2).fill("2");
    await page.getByRole("button", { name: /Run 24h Simulation/i }).click();

    await expect(page.getByText(/Static Fixed On-Demand/i)).toBeVisible();
    await expect(page.getByText("Over-Provisioning Waste")).toBeVisible();
    await expect(page.locator(".recharts-responsive-container")).toHaveCount(2);
    await expect(page.getByRole("cell", { name: "00:00" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "23:00" })).toBeVisible();

    await page.getByRole("button", { name: /Official PS-02 Defaults/i }).click();
    await expect(numInputs.nth(0)).toHaveValue("70");
    await expect(numInputs.nth(1)).toHaveValue("1");
    await expect(numInputs.nth(2)).toHaveValue("1");
  });

  test("5. RepoLens live public GitHub repository analysis and invalid URL rejection", async ({
    page,
  }) => {
    await page.goto("/repolens");

    // Switch to Public GitHub URL mode and test invalid SSRF URL rejection first
    await page.getByRole("button", { name: "Public GitHub URL" }).click();
    const urlInput = page.getByPlaceholder("https://github.com/owner/repository");
    await urlInput.fill("http://127.0.0.1:8000/internal");
    await page
      .getByRole("button", { name: /Inspect Stack & Synthesize Architecture/i })
      .click();

    await expect(page.getByText(/Invalid GitHub repository URL/i)).toBeVisible();

    // Now test real public GitHub repository inspection (pallets/click — lightweight Python repo)
    await urlInput.fill("https://github.com/pallets/click");
    await page
      .getByRole("button", { name: /Inspect Stack & Synthesize Architecture/i })
      .click();

    await expect(page.getByText("Detected Topology")).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText("Synthesized Monthly Cost")).toBeVisible();
    await expect(page.getByText("Python 3")).toBeVisible();
  });

  test("6. CloudOpt infrastructure optimization audit and interactive inputs", async ({
    page,
  }) => {
    await page.goto("/cloudopt");

    await expect(page.getByText("Identified Monthly Savings")).toBeVisible();

    const inputs = page.locator('input[type="number"]');
    await inputs.nth(0).fill("6"); // Static Instances = 6
    await inputs.nth(1).fill("1500"); // Provisioned GB = 1500
    await inputs.nth(2).fill("300"); // Used GB = 300
    await page.getByRole("button", { name: /Run Optimization Audit/i }).click();

    await expect(page.getByText(/1,200 GB reclaimable storage/i)).toBeVisible();
    await expect(page.getByText("Optimal Hybrid Reserved + Burst Split")).toBeVisible();
  });

  test("7. Scenario Studio full lifecycle: create, reload persistence, read-only share in anonymous browser, compare, update, delete & empty state", async ({
    page,
    browser,
  }) => {
    await page.goto("/architect");
    await expect(page.getByText("Recommended Service Model")).toBeVisible();

    const labelInput = page.getByPlaceholder("e.g., University Admission Portal");

    // Create Scenario 1
    await labelInput.fill("E2E Alpha Workload");
    await page.getByRole("button", { name: /Save to Cloud DB/i }).click();
    const banner1 = page.locator("text=/Saved to Neon PostgreSQL with shareable slug/i");
    await expect(banner1).toBeVisible();
    const bannerText1 = (await banner1.textContent()) ?? "";
    const slugMatch = bannerText1.match(/slug "(cw-[a-z0-9]+)"/);
    expect(slugMatch).not.toBeNull();
    const alphaSlug = slugMatch![1];

    // Create Scenario 2 with Campus Data Residency ON (315 RPS bursty curve -> Hybrid Cloud)
    await labelInput.fill("E2E Beta Campus Workload");
    await page.getByRole("switch", { name: /Campus Data Residency Mandate/i }).click();
    await page.getByRole("button", { name: /Evaluate Architecture & Monthly Cost/i }).click();
    await expect(page.getByText("Hybrid Cloud").first()).toBeVisible();
    await page.getByRole("button", { name: /Save to Cloud DB/i }).click();
    await expect(
      page.locator("text=/Saved to Neon PostgreSQL with shareable slug/i")
    ).toBeVisible();

    // Navigate to Scenario Studio and reload browser to verify real DB persistence
    await page.goto("/scenarios");
    await expect(page.getByText("E2E Alpha Workload").first()).toBeVisible();
    await expect(page.getByText("E2E Beta Campus Workload").first()).toBeVisible();

    await page.reload();
    await expect(page.getByText("E2E Alpha Workload").first()).toBeVisible();
    await expect(page.getByText("E2E Beta Campus Workload").first()).toBeVisible();

    // Test read-only public share link in a separate anonymous browser context (zero localStorage tokens)
    const anonContext = await browser.newContext();
    const anonPage = await anonContext.newPage();
    await anonPage.goto(`/scenarios?share=${alphaSlug}`);
    await expect(anonPage.getByText("E2E Alpha Workload").first()).toBeVisible();
    await expect(anonPage.getByText("Read-Only").first()).toBeVisible();
    await expect(
      anonPage.getByRole("button", { name: /Rename E2E Alpha Workload/i })
    ).toHaveCount(0);
    await expect(
      anonPage.getByRole("button", { name: /Delete E2E Alpha Workload/i })
    ).toHaveCount(0);
    await anonContext.close();

    // Back in Creator context: save Cloud Comparison URL & verify side-by-side matrix
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: /Save Cloud Comparison URL/i }).click();
    const cmpNotice = page.locator("text=/Saved comparison set \"(cmp-[a-z0-9]+)\"/i");
    await expect(cmpNotice).toBeVisible();
    const cmpText = (await cmpNotice.textContent()) ?? "";
    const cmpSlug = cmpText.match(/(cmp-[a-z0-9]+)/)![1];

    await page.goto(`/scenarios?compare=${cmpSlug}`);
    await expect(page.getByText(/Loaded shared comparison set/i)).toBeVisible();
    await expect(page.getByText("Side-by-Side Matrix")).toBeVisible();

    // Inline update (Rename) Scenario Alpha using creator edit token
    await page.getByRole("button", { name: /Rename E2E Alpha Workload/i }).click();
    const editInput = page.locator("table input").first();
    await editInput.fill("E2E Alpha Renamed");
    await editInput.locator("..").locator("button").first().click();
    await expect(
      page.getByText('Updated scenario title to "E2E Alpha Renamed".')
    ).toBeVisible();

    // Reload and confirm rename persisted in PostgreSQL
    await page.reload();
    await expect(page.getByText("E2E Alpha Renamed").first()).toBeVisible();

    // Delete both scenarios as authorized owner & clean local staged items to verify EmptyState
    await page.getByRole("button", { name: /Delete E2E Alpha Renamed/i }).click();
    await expect(page.getByRole("button", { name: /Delete E2E Alpha Renamed/i })).toHaveCount(0);

    await page.getByRole("button", { name: /Delete E2E Beta Campus Workload/i }).click();
    await expect(
      page.getByRole("button", { name: /Delete E2E Beta Campus Workload/i })
    ).toHaveCount(0);

    // Clear staged shelf items to confirm EmptyState renders cleanly
    await page.evaluate(() => {
      window.localStorage.removeItem("kling.staged_scenarios.v1");
      window.localStorage.removeItem("cloudwise.staged_scenarios.v1");
    });
    await page.reload();
    await expect(page.getByText("No Scenarios Saved or Staged Yet")).toBeVisible();
  });

  test("8. Loading states, simulated API failure error banner, and retry recovery", async ({
    page,
  }) => {
    let interceptCount = 0;
    await page.route("**/api/estimate", async (route) => {
      interceptCount += 1;
      if (interceptCount === 1) {
        // Delay first call slightly so LoadingState is observable, then abort to trigger ErrorState
        await new Promise((r) => setTimeout(r, 400));
        await route.abort("failed");
      } else {
        await route.continue();
      }
    });

    await page.goto("/architect");
    await expect(page.getByText("Computing deterministic evaluation")).toBeVisible();
    await expect(page.getByText("Backend Telemetry Unavailable")).toBeVisible();

    // Click Retry Connection -> route.continue() succeeds and restores normal results
    await page.getByRole("button", { name: "Retry Connection" }).click();
    await expect(page.getByText("Recommended Service Model")).toBeVisible();
  });

  test("9. Responsive mobile layout (375x812) across marketing site & workspace drawer with zero horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    // Check mobile marketing homepage first
    await page.goto("/");
    const marketingMenuBtn = page.getByRole("button", { name: "Open menu" });
    await expect(marketingMenuBtn).toBeVisible();
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(homeOverflow).toBe(false);

    // Check mobile workspace navigation drawer on /overview -> /elasticity
    await page.goto("/overview");
    const menuButton = page.getByRole("button", { name: "Open navigation" });
    await expect(menuButton).toBeVisible();
    await menuButton.click();

    const mobileElasticityLink = page
      .getByRole("navigation", { name: "Primary modules" })
      .getByRole("link", { name: /Elasticity Lab/i });
    await expect(mobileElasticityLink).toBeVisible();
    await mobileElasticityLink.click();

    await expect(page).toHaveURL(/\/elasticity/);
    await expect(
      page.getByText("24-Hour Auto-Scaling & Scale-Up Delay Simulator")
    ).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
