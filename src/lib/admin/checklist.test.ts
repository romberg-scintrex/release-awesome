import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { buildChecklist, emailLocalPart, type ChecklistInput } from "./checklist";

const fresh: ChecklistInput = {
  name: "jane.doe", // what handle_new_user() sets from jane.doe@example.com
  emailLocalPart: "jane.doe",
  role: "",
  description: "",
  heroFrontURL: null,
  heroBackURL: null,
  publishedProjects: 0,
};
const done = (c: ReturnType<typeof buildChecklist>, id: string) => c.items.find((i) => i.id === id)!.done;

describe("buildChecklist", () => {
  it("a brand-new account has every item open", () => {
    const c = buildChecklist(fresh);
    expect(c.doneCount).toBe(0);
    expect(c.complete).toBe(false);
  });

  it("the default name (the email's local part) does not count as a name", () => {
    expect(done(buildChecklist({ ...fresh, name: "JANE.DOE " }), "name")).toBe(false);
    expect(done(buildChecklist({ ...fresh, name: "Jane Doe" }), "name")).toBe(true);
  });

  it("an empty name is not a name, even with no known email", () => {
    expect(done(buildChecklist({ ...fresh, name: "  ", emailLocalPart: null }), "name")).toBe(false);
  });

  it("hero needs both images", () => {
    expect(done(buildChecklist({ ...fresh, heroFrontURL: "https://x/a.png" }), "hero")).toBe(false);
    expect(done(buildChecklist({ ...fresh, heroFrontURL: "https://x/a.png", heroBackURL: "https://x/b.png" }), "hero")).toBe(true);
  });

  it("a draft project does not complete the project item; a published one does", () => {
    expect(done(buildChecklist({ ...fresh, publishedProjects: 0 }), "project")).toBe(false);
    expect(done(buildChecklist({ ...fresh, publishedProjects: 1 }), "project")).toBe(true);
  });

  it("is complete when everything is set", () => {
    const c = buildChecklist({
      name: "Jane Doe",
      emailLocalPart: "jane.doe",
      role: "Designer",
      description: "Hi",
      heroFrontURL: "https://x/a.png",
      heroBackURL: "https://x/b.png",
      publishedProjects: 2,
    });
    expect(c.complete).toBe(true);
    expect(c.doneCount).toBe(5);
  });

  it("property: doneCount always equals the number of done items", () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), fc.string(), fc.nat(5), (name, role, description, p) => {
        const c = buildChecklist({ ...fresh, name, role, description, publishedProjects: p });
        return c.doneCount === c.items.filter((i) => i.done).length && c.complete === (c.doneCount === 5);
      }),
    );
  });
});

describe("emailLocalPart", () => {
  it("returns the part before the last @", () => {
    expect(emailLocalPart("a.b@c.co")).toBe("a.b");
    expect(emailLocalPart("nope")).toBeNull();
    expect(emailLocalPart(null)).toBeNull();
    expect(emailLocalPart("@x.co")).toBeNull();
  });
});
