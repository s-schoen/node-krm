import { describe, expect, it } from "vitest";
import { PermissionAction, type Role } from "./types.js";
import { canAccessResource } from "./rbac.js";

describe("RBAC", () => {
  it("manage should allow read and write", () => {
    const testObject = "/";
    const testRole: Role = {
      id: "",
      name: "test",
      permissions: [
        {
          action: PermissionAction.MANAGE,
          subject: testObject,
        },
      ],
    };

    const canManage = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      testObject
    );
    const canRead = canAccessResource(
      testRole,
      PermissionAction.READ,
      testObject
    );
    const canWrite = canAccessResource(
      testRole,
      PermissionAction.WRITE,
      testObject
    );

    expect(canManage).toBe(true);
    expect(canRead).toBe(true);
    expect(canWrite).toBe(true);
  });

  it("write should allow read", () => {
    const testObject = "/";
    const testRole: Role = {
      id: "",
      name: "test",
      permissions: [
        {
          action: PermissionAction.WRITE,
          subject: testObject,
        },
      ],
    };

    const canManage = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      testObject
    );
    const canRead = canAccessResource(
      testRole,
      PermissionAction.READ,
      testObject
    );
    const canWrite = canAccessResource(
      testRole,
      PermissionAction.WRITE,
      testObject
    );

    expect(canManage).toBe(false);
    expect(canRead).toBe(true);
    expect(canWrite).toBe(true);
  });

  it("read should allow only read", () => {
    const testObject = "/";
    const testRole: Role = {
      id: "",
      name: "test",
      permissions: [
        {
          action: PermissionAction.READ,
          subject: testObject,
        },
      ],
    };

    const canManage = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      testObject
    );
    const canRead = canAccessResource(
      testRole,
      PermissionAction.READ,
      testObject
    );
    const canWrite = canAccessResource(
      testRole,
      PermissionAction.WRITE,
      testObject
    );

    expect(canManage).toBe(false);
    expect(canRead).toBe(true);
    expect(canWrite).toBe(false);
  });

  it("should match regex paths", () => {
    const testRole: Role = {
      id: "",
      name: "test",
      permissions: [
        {
          action: PermissionAction.MANAGE,
          subject: "/test/[a-z]+/test",
        },
      ],
    };

    const canSuffix = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      "/test/test/test"
    );
    const canWrongSuffix = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      "/test/test/not-allowed"
    );
    const canSub = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      "/other/test/test"
    );

    expect(canSuffix).toBe(true);
    expect(canWrongSuffix).toBe(false);
    expect(canSub).toBe(false);
  });

  it("should check fields", () => {
    const testObject = "/";
    const testRole: Role = {
      id: "",
      name: "test",
      permissions: [
        {
          action: PermissionAction.MANAGE,
          subject: testObject,
          fields: ["testField"],
        },
      ],
    };

    const canAllField = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      testObject
    );
    const canCorrectField = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      testObject,
      ["testField"]
    );
    const canOtherField = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      testObject,
      ["notTestField"]
    );

    expect(canAllField).toBe(false);
    expect(canCorrectField).toBe(true);
    expect(canOtherField).toBe(false);
  });

  it("should handle fields that are missing in permission correctly", () => {
    const testObject = "/";
    const testRole: Role = {
      id: "",
      name: "test",
      permissions: [
        {
          action: PermissionAction.MANAGE,
          subject: testObject,
        },
      ],
    };

    const canField = canAccessResource(
      testRole,
      PermissionAction.MANAGE,
      testObject,
      ["testField"]
    );

    expect(canField).toBe(true);
  });

  it("should handle multiple permission correctly", () => {
    const testRole: Role = {
      id: "",
      name: "test",
      permissions: [
        {
          action: PermissionAction.READ,
          subject: "/",
        },
        {
          action: PermissionAction.MANAGE,
          subject: "/",
        },
      ],
    };

    const can = canAccessResource(testRole, PermissionAction.MANAGE, "/");

    expect(can).toBe(true);
  });

  it("should handle role array correctly", () => {
    const roles = [
      {
        id: "",
        name: "test",
        permissions: [
          {
            action: PermissionAction.READ,
            subject: "/test",
          },
        ],
      },
      {
        id: "",
        name: "test",
        permissions: [
          {
            action: PermissionAction.WRITE,
            subject: "/test",
          },
        ],
      },
    ];

    const can = canAccessResource(roles, PermissionAction.WRITE, "/test");

    expect(can).toBe(true);
  });
});
