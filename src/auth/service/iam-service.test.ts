import { beforeEach, describe, expect, it } from "vitest";
import { mock, mockReset } from "vitest-mock-extended";
import {
  type GroupCreateOptions,
  type GroupPatchOptions,
  IAMService,
  type RoleCreateOptions,
  type RolePatchOptions,
  type UserPatchOptions,
} from "./iam-service.js";
import { mockLogger } from "../../test/utils.js";
import {
  type Group,
  PermissionAction,
  type Role,
  type User,
  UserType,
} from "../types.js";
import { APIError, NotFoundError } from "../../core/error.js";
import type { Repository } from "../../core/types.js";
import type { UserRepository } from "../repository/user.js";

describe("IAMService", () => {
  const ctx = {
    correlationId: "cid-test",
    logger: mockLogger(),
  };
  const userRepositoryMock = mock<UserRepository>();
  const groupRepositoryMock = mock<Repository<Group>>();
  const roleRepositoryMock = mock<Repository<Role>>();

  const uut = new IAMService({
    userRepository: userRepositoryMock,
    groupRepository: groupRepositoryMock,
    roleRepository: roleRepositoryMock,
  });

  beforeEach(() => {
    mockReset(userRepositoryMock);
    mockReset(groupRepositoryMock);
    mockReset(roleRepositoryMock);
  });

  describe("User", () => {
    it("successful list", async () => {
      const expected: User[] = [
        {
          id: "id",
          type: UserType.LOCAL,
          username: "test",
          displayName: "Test User",
          groups: [],
        },
        {
          id: "id2",
          type: UserType.LOCAL,
          username: "test2",
          displayName: "Test User 2",
          groups: [],
        },
      ];

      userRepositoryMock.list.mockReturnValue(Promise.resolve(expected));
      const actual = await uut.getUsers(ctx);

      expect(actual).toBe(expected);
    });

    it("successful get", async () => {
      const expected: User = {
        id: "id",
        type: UserType.LOCAL,
        username: "test",
        displayName: "Test User",
        groups: [],
      };

      userRepositoryMock.get.mockReturnValue(Promise.resolve(expected));
      const actual = await uut.getUserById(ctx, "id");

      expect(actual).toBe(expected);
    });

    it("get should fail for non existing id", async () => {
      userRepositoryMock.get.mockRejectedValue(new NotFoundError("", ""));
      await expect(uut.getUserById(ctx, "test")).rejects.toThrowError(
        NotFoundError
      );
    });

    it("successful create", async () => {
      const testGroup: Group = {
        id: "grp-test",
        name: "Test Group",
        roles: [],
      };
      const expected: User = {
        id: "id",
        type: UserType.LOCAL,
        username: "test",
        displayName: "Test User",
        groups: [testGroup.id],
      };

      groupRepositoryMock.get.mockResolvedValue(testGroup);
      const actual = await uut.createUser(ctx, {
        displayName: expected.displayName,
        username: expected.username,
        groups: expected.groups,
        password: "test",
      });

      expect(actual.id).not.toHaveLength(0);
      expect(actual.username).toBe(expected.username);
      expect(actual.displayName).toBe(expected.displayName);
      expect(actual.groups).toBe(expected.groups);
      expect(actual.passwordHash).not.toHaveLength(0);
      expect(groupRepositoryMock.get).toHaveBeenCalledWith(ctx, testGroup.id);
    });

    it("should fail to create with non existing group", async () => {
      const expected: User = {
        id: "id",
        type: UserType.LOCAL,
        username: "test",
        displayName: "Test User",
        groups: ["grp-test"],
      };

      groupRepositoryMock.get.mockRejectedValue(new NotFoundError("group", ""));

      await expect(
        uut.createUser(ctx, {
          displayName: expected.displayName,
          username: expected.username,
          groups: expected.groups,
          password: "test",
        })
      ).rejects.toThrowError(APIError);
      expect(groupRepositoryMock.get).toHaveBeenCalledWith(ctx, "grp-test");
    });

    it("successful delete", async () => {
      const userToDelete: User = {
        id: "test-id",
        type: UserType.LOCAL,
        username: "test-user",
        displayName: "Test User",
        groups: [],
      };

      userRepositoryMock.get.mockResolvedValue(userToDelete);
      userRepositoryMock.delete.mockResolvedValue();

      const actual = await uut.deleteUser(ctx, userToDelete.id);

      expect(actual).toBe(userToDelete);
      expect(userRepositoryMock.get).toHaveBeenCalledWith(ctx, userToDelete.id);
      expect(userRepositoryMock.delete).toHaveBeenCalledWith(
        ctx,
        userToDelete.id
      );
    });

    it("delete should fail for non existing id", async () => {
      const nonExistingId = "non-existing-id";

      userRepositoryMock.get.mockRejectedValue(
        new NotFoundError("User not found", nonExistingId)
      );

      await expect(uut.deleteUser(ctx, nonExistingId)).rejects.toThrowError(
        NotFoundError
      );

      expect(userRepositoryMock.get).toHaveBeenCalledWith(ctx, nonExistingId);
      expect(userRepositoryMock.delete).not.toHaveBeenCalled();
    });

    it("successful update", async () => {
      const addedGroup = {
        id: "group-1",
        name: "test-group",
        roles: [],
      };

      const existingUser: User = {
        id: "test-id",
        type: UserType.LOCAL,
        username: "old-username",
        displayName: "Old Display Name",
        groups: [],
      };

      const update: UserPatchOptions = {
        displayName: "New Display Name",
        groups: [addedGroup.id],
      };

      const expectedUser = {
        ...existingUser,
        ...update,
      };

      groupRepositoryMock.get.mockResolvedValue(addedGroup);
      userRepositoryMock.get.mockResolvedValue(existingUser);
      userRepositoryMock.update.mockResolvedValue();

      const actual = await uut.updateUser(ctx, existingUser.id, update);

      expect(actual).toEqual(expectedUser);
      expect(groupRepositoryMock.get).toHaveBeenCalledWith(ctx, addedGroup.id);
      expect(userRepositoryMock.get).toHaveBeenCalledWith(ctx, existingUser.id);
      expect(userRepositoryMock.update).toHaveBeenCalledWith(
        ctx,
        existingUser.id,
        expectedUser
      );
    });

    it("update should fail for non existing id", async () => {
      const nonExistingId = "non-existing-id";
      const update: UserPatchOptions = {
        displayName: "New Display Name",
      };

      userRepositoryMock.get.mockRejectedValue(
        new NotFoundError("User not found", nonExistingId)
      );

      await expect(
        uut.updateUser(ctx, nonExistingId, update)
      ).rejects.toThrowError(NotFoundError);

      expect(userRepositoryMock.get).toHaveBeenCalledWith(ctx, nonExistingId);
      expect(userRepositoryMock.update).not.toHaveBeenCalled();
    });

    it("update should fail for non existing group", async () => {
      const existingUser: User = {
        id: "test-id",
        type: UserType.LOCAL,
        username: "old-username",
        displayName: "Old Display Name",
        groups: [],
      };

      const update: UserPatchOptions = {
        displayName: "New Display Name",
        groups: ["test"],
      };

      groupRepositoryMock.get.mockRejectedValue(
        new NotFoundError("group", "test")
      );
      userRepositoryMock.get.mockResolvedValue(existingUser);
      userRepositoryMock.update.mockResolvedValue();

      await expect(
        uut.updateUser(ctx, existingUser.id, update)
      ).rejects.toThrowError(APIError);
      expect(groupRepositoryMock.get).toHaveBeenCalledWith(ctx, "test");
      expect(userRepositoryMock.update).not.toHaveBeenCalled();
    });
  });

  describe("Group", () => {
    it("successful list", async () => {
      const expected: Group[] = [
        {
          id: "group-1",
          name: "test-group-1",
          roles: [],
        },
        {
          id: "group-2",
          name: "test-group-2",
          roles: [],
        },
      ];

      groupRepositoryMock.list.mockResolvedValue(expected);
      const actual = await uut.getGroups(ctx);

      expect(actual).toBe(expected);
      expect(groupRepositoryMock.list).toHaveBeenCalledWith(ctx);
    });

    it("should propagate unexpected errors", async () => {
      const error = new Error("Unexpected error");
      groupRepositoryMock.list.mockRejectedValue(error);

      await expect(uut.getGroups(ctx)).rejects.toThrow(error);
    });

    it("successful get", async () => {
      const expected: Group = {
        id: "group-1",
        name: "test-group",
        roles: [],
      };

      groupRepositoryMock.get.mockResolvedValue(expected);
      const actual = await uut.getGroupById(ctx, "group-1");

      expect(actual).toBe(expected);
      expect(groupRepositoryMock.get).toHaveBeenCalledWith(ctx, "group-1");
    });

    it("get should fail for non existing id", async () => {
      const nonExistingId = "non-existing-group";

      groupRepositoryMock.get.mockRejectedValue(
        new NotFoundError("Group not found", nonExistingId)
      );

      await expect(uut.getGroupById(ctx, nonExistingId)).rejects.toThrow(
        NotFoundError
      );

      expect(groupRepositoryMock.get).toHaveBeenCalledWith(ctx, nonExistingId);
    });

    it("successful create with valid roles", async () => {
      const groupToCreate: GroupCreateOptions = {
        name: "test-group",
        roles: ["role-1"],
      };

      // Mock successful role validation
      roleRepositoryMock.get.mockResolvedValue({
        id: "role-1",
        name: "Role 1",
        permissions: [],
      });
      groupRepositoryMock.create.mockResolvedValue();

      const actual = await uut.createGroup(ctx, groupToCreate);

      expect(actual.id).toBeTruthy(); // Should have generated ID
      expect(actual.name).toBe(groupToCreate.name);
      expect(actual.roles).toEqual(groupToCreate.roles);

      // Verify role validation was called for each role
      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, "role-1");

      // Verify group creation was called
      expect(groupRepositoryMock.create).toHaveBeenCalledWith(ctx, actual);
    });

    it("should fail to create when roles do not exist", async () => {
      const groupToCreate: GroupCreateOptions = {
        name: "test-group",
        roles: ["non-existing-role"],
      };

      // Mock role not found
      roleRepositoryMock.get.mockRejectedValue(
        new NotFoundError("Role not found", "non-existing-role")
      );

      await expect(uut.createGroup(ctx, groupToCreate)).rejects.toThrow(
        APIError
      );

      // Verify role validation was attempted
      expect(roleRepositoryMock.get).toHaveBeenCalledWith(
        ctx,
        "non-existing-role"
      );

      // Verify group was not created
      expect(groupRepositoryMock.create).not.toHaveBeenCalled();
    });

    it("successful delete", async () => {
      const groupToDelete: Group = {
        id: "group-1",
        name: "test-group",
        roles: [],
      };

      // Mock successful group fetch and deletion
      groupRepositoryMock.get.mockResolvedValue(groupToDelete);
      groupRepositoryMock.delete.mockResolvedValue();

      const actual = await uut.deleteGroup(ctx, groupToDelete.id);

      expect(actual).toBe(groupToDelete);
      expect(groupRepositoryMock.get).toHaveBeenCalledWith(
        ctx,
        groupToDelete.id
      );
      expect(groupRepositoryMock.delete).toHaveBeenCalledWith(
        ctx,
        groupToDelete.id
      );
    });

    it("delete should fail for non existing id", async () => {
      const nonExistingId = "non-existing-group";

      groupRepositoryMock.get.mockRejectedValue(
        new NotFoundError("Group not found", nonExistingId)
      );

      await expect(uut.deleteGroup(ctx, nonExistingId)).rejects.toThrow(
        NotFoundError
      );

      expect(groupRepositoryMock.get).toHaveBeenCalledWith(ctx, nonExistingId);
      expect(groupRepositoryMock.delete).not.toHaveBeenCalled();
    });

    it("successful update with valid roles", async () => {
      const existingGroup: Group = {
        id: "group-1",
        name: "old-name",
        roles: ["old-role"],
      };

      const update: GroupPatchOptions = {
        name: "new-name",
        roles: ["role-1", "role-2"],
      };

      // Mock successful group fetch and role validation
      groupRepositoryMock.get.mockResolvedValue(existingGroup);
      roleRepositoryMock.get.mockResolvedValue({
        id: "role-1",
        name: "Role 1",
        permissions: [],
      });
      roleRepositoryMock.get.mockResolvedValue({
        id: "role-2",
        name: "Role 2",
        permissions: [],
      });
      groupRepositoryMock.update.mockResolvedValue();

      const actual = await uut.updateGroup(ctx, existingGroup.id, update);

      // Verify role validation was called for each role
      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, "role-1");
      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, "role-2");

      // Verify group update was called with merged object
      expect(groupRepositoryMock.update).toHaveBeenCalledWith(
        ctx,
        existingGroup.id,
        actual
      );

      expect(actual.id).toBe(existingGroup.id);
      expect(actual.name).toBe(update.name);
      expect(actual.roles).toEqual(update.roles);
    });

    it("should fail when update contains invalid role IDs", async () => {
      const existingGroup: Group = {
        id: "group-1",
        name: "test-group",
        roles: ["existing-role"],
      };

      const update: GroupPatchOptions = {
        roles: ["non-existing-role"],
      };

      // Mock group fetch success but role validation failure
      groupRepositoryMock.get.mockResolvedValue(existingGroup);
      roleRepositoryMock.get.mockRejectedValue(
        new NotFoundError("Role not found", "non-existing-role")
      );

      await expect(
        uut.updateGroup(ctx, existingGroup.id, update)
      ).rejects.toThrow(APIError);

      // Verify role validation was attempted
      expect(roleRepositoryMock.get).toHaveBeenCalledWith(
        ctx,
        "non-existing-role"
      );

      // Verify group was not updated
      expect(groupRepositoryMock.update).not.toHaveBeenCalled();
    });

    it("should fail when group does not exist", async () => {
      const nonExistingId = "non-existing-group";
      const update: GroupPatchOptions = {
        name: "new-name",
      };

      groupRepositoryMock.get.mockRejectedValue(
        new NotFoundError("Group not found", nonExistingId)
      );

      await expect(uut.updateGroup(ctx, nonExistingId, update)).rejects.toThrow(
        NotFoundError
      );

      expect(groupRepositoryMock.get).toHaveBeenCalledWith(ctx, nonExistingId);
      expect(groupRepositoryMock.update).not.toHaveBeenCalled();
    });

    it("successful retrieval of group roles", async () => {
      const testGroup: Group = {
        id: "group-1",
        name: "Test Group",
        roles: ["role-1", "role-2"],
      };
      const testRoles: Role[] = [
        {
          id: "role-1",
          name: "Admin",
          permissions: [{ action: PermissionAction.MANAGE, subject: "users" }],
        },
        {
          id: "role-2",
          name: "Reader",
          permissions: [{ action: PermissionAction.READ, subject: "users" }],
        },
      ];

      roleRepositoryMock.get.mockImplementation((ctx, id) =>
        Promise.resolve(testRoles.find((r) => r.id === id)!)
      );
      groupRepositoryMock.get.mockResolvedValue(testGroup);

      const actual = await uut.getGroupRoles(ctx, testGroup.id);

      expect(actual).toEqual(testRoles);
      expect(groupRepositoryMock.get).toHaveBeenCalledWith(ctx, testGroup.id);
      expect(roleRepositoryMock.get).toHaveBeenCalledTimes(2);
      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, "role-1");
      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, "role-2");
    });
  });

  describe("Role", () => {
    it("successful get roles list", async () => {
      const expectedRoles: Role[] = [
        {
          id: "role-1",
          name: "Admin",
          permissions: [{ action: PermissionAction.READ, subject: "users" }],
        },
      ];

      roleRepositoryMock.list.mockResolvedValue(expectedRoles);

      const actual = await uut.getRoles(ctx);

      expect(actual).toBe(expectedRoles);
      expect(roleRepositoryMock.list).toHaveBeenCalledWith(ctx);
    });

    it("successful get role by id", async () => {
      const expectedRole: Role = {
        id: "role-1",
        name: "Admin",
        permissions: [{ action: PermissionAction.READ, subject: "users" }],
      };

      roleRepositoryMock.get.mockResolvedValue(expectedRole);

      const actual = await uut.getRoleById(ctx, expectedRole.id);

      expect(actual).toBe(expectedRole);
      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, expectedRole.id);
    });

    it("get should propagate NotFoundError for non-existing role", async () => {
      const nonExistingId = "non-existing-role";
      const notFoundError = new NotFoundError("Role not found", nonExistingId);

      roleRepositoryMock.get.mockRejectedValue(notFoundError);

      await expect(uut.getRoleById(ctx, nonExistingId)).rejects.toThrow(
        NotFoundError
      );

      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, nonExistingId);
    });

    it("successful role creation", async () => {
      const roleToCreate: RoleCreateOptions = {
        name: "Test Role",
        permissions: [{ action: PermissionAction.READ, subject: "users" }],
      };

      roleRepositoryMock.create.mockResolvedValue();

      const actual = await uut.createRole(ctx, roleToCreate);

      expect(actual.id).toBeTruthy();
      expect(actual.name).toBe(roleToCreate.name);
      expect(actual.permissions).toBe(roleToCreate.permissions);

      expect(roleRepositoryMock.create).toHaveBeenCalled();
    });

    it("successful role deletion", async () => {
      const roleToDelete: Role = {
        id: "role-1",
        name: "Admin Role",
        permissions: [{ action: PermissionAction.READ, subject: "users" }],
      };

      roleRepositoryMock.get.mockResolvedValue(roleToDelete);
      roleRepositoryMock.delete.mockResolvedValue();

      const actual = await uut.deleteRole(ctx, roleToDelete.id);

      expect(actual).toBe(roleToDelete);
      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, roleToDelete.id);
      expect(roleRepositoryMock.delete).toHaveBeenCalledWith(
        ctx,
        roleToDelete.id
      );
    });

    it("should propagate NotFoundError when role does not exist", async () => {
      const nonExistingId = "non-existing-role";
      const notFoundError = new NotFoundError("Role not found", nonExistingId);

      roleRepositoryMock.get.mockRejectedValue(notFoundError);

      await expect(uut.deleteRole(ctx, nonExistingId)).rejects.toThrow(
        NotFoundError
      );

      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, nonExistingId);
      expect(roleRepositoryMock.delete).not.toHaveBeenCalled();
    });

    it("successful role update with partial update", async () => {
      const existingRole: Role = {
        id: "role-1",
        name: "Admin Role",
        permissions: [{ action: PermissionAction.READ, subject: "users" }],
      };
      const update: RolePatchOptions = {
        name: "Super Admin",
      };

      roleRepositoryMock.get.mockResolvedValue(existingRole);
      roleRepositoryMock.update.mockResolvedValue();

      const actual = await uut.updateRole(ctx, existingRole.id, update);

      expect(actual.id).toBe(existingRole.id);
      expect(actual.name).toBe(update.name);
      expect(actual.permissions).toBe(existingRole.permissions);

      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, existingRole.id);
      expect(roleRepositoryMock.update).toHaveBeenCalled();
    });

    it("should propagate NotFoundError when role does not exist", async () => {
      const nonExistingId = "non-existing-role";
      const update: RolePatchOptions = { name: "New Name" };
      const notFoundError = new NotFoundError("Role not found", nonExistingId);

      roleRepositoryMock.get.mockRejectedValue(notFoundError);

      await expect(uut.updateRole(ctx, nonExistingId, update)).rejects.toThrow(
        NotFoundError
      );

      expect(roleRepositoryMock.get).toHaveBeenCalledWith(ctx, nonExistingId);
      expect(roleRepositoryMock.update).not.toHaveBeenCalled();
    });
  });
});
