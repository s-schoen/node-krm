import type {
  CrudRouteOptions,
  RequestContext,
} from "../core/plugins/generic-crud/types.js";
import { z } from "zod/v4";
import { APIError } from "../core/error.js";
import { StatusCodes } from "../core/http-status-codes.js";
import { generateID, UIDSchema } from "../core/unique-id.js";

const todoItemSchema = z.strictObject({
  id: UIDSchema,
  task: z.string().nonempty(),
  done: z.boolean(),
});
const todoItemCreateSchema = z.strictObject({
  task: todoItemSchema.shape.task,
  done: todoItemSchema.shape.done.optional(),
});
const todoItemUpdateSchema = z.strictObject({
  task: todoItemSchema.shape.task.optional(),
  done: todoItemSchema.shape.done.optional(),
});
const todoItemFilterSchema = z
  .strictObject({
    done: todoItemSchema.shape.done,
  })
  .partial();

type TodoItem = z.infer<typeof todoItemSchema>;
type TodoItemCreateBody = z.infer<typeof todoItemCreateSchema>;
type TodoItemUpdateBody = z.infer<typeof todoItemUpdateSchema>;
type TodoItemFilter = z.infer<typeof todoItemFilterSchema>;

const todos: TodoItem[] = [
  {
    id: "todo-vtr9kt5tj8dmc0p5",
    task: "REST API",
    done: false,
  },
  {
    id: "todo-eqr4ltqho3ihgnyp",
    task: "Clone Template",
    done: true,
  },
];

const handleCreate = (
  ctx: RequestContext,
  validatedBody: TodoItemCreateBody
): Promise<TodoItem> => {
  const item = {
    id: generateID("todo"),
    task: validatedBody.task,
    done: validatedBody.done || false,
  };
  todos.push(item);
  return Promise.resolve(item);
};

const handleList = (
  ctx: RequestContext,
  filter: TodoItemFilter
): Promise<TodoItem[]> => {
  if (filter.done !== undefined) {
    return Promise.resolve(todos.filter((i) => i.done === filter.done));
  }
  return Promise.resolve(todos);
};

const handleGet = (ctx: RequestContext, id: string): Promise<TodoItem> => {
  const item = todos.find((i) => i.id === id);
  if (!item) {
    throw new APIError(
      StatusCodes.NOT_FOUND,
      `todo item with id ${id} not found`
    );
  }
  return Promise.resolve(item);
};

const handlePatch = (
  ctx: RequestContext,
  id: string,
  update: TodoItemUpdateBody
): Promise<TodoItem> => {
  const index = todos.findIndex((i) => i.id === id);

  // id not found
  if (index === -1) {
    throw new APIError(
      StatusCodes.NOT_FOUND,
      `todo item with id ${id} not found`
    );
  }

  if (update.task) {
    // update task
    todos[index]!.task = update.task;
  }

  if (update.done) {
    // update done
    todos[index]!.done = update.done;
  }

  return Promise.resolve(todos[index]!);
};

const handleDelete = (ctx: RequestContext, id: string): Promise<TodoItem> => {
  const index = todos.findIndex((i) => i.id === id);
  if (index === -1) {
    throw new APIError(
      StatusCodes.NOT_FOUND,
      `todo item with id ${id} not found`
    );
  }

  const item = todos[index]!;
  todos.splice(index, 1);
  return Promise.resolve(item);
};

export const TodoCrudRoutes: CrudRouteOptions<
  TodoItem,
  TodoItemCreateBody,
  TodoItemUpdateBody,
  TodoItemFilter
> = {
  uniqueIDSchema: UIDSchema,
  methods: {
    create: {
      bodySchema: todoItemCreateSchema,
      create: handleCreate,
    },
    list: {
      filterSchema: todoItemFilterSchema,
      list: handleList,
    },
    get: {
      get: handleGet,
    },
    patch: {
      bodySchema: todoItemUpdateSchema,
      patch: handlePatch,
    },
    delete: {
      delete: handleDelete,
    },
  },
};
