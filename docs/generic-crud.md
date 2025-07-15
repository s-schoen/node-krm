# Generic CRUD Routes

Generic CRUD routes can be automatically created by deriving a class from the `CrudModel` (`src/model/api/crud-base.ts`) class.
Just define the model operation on how to retrieve and manipulate data as well as schemas.
The base class will handle the actual route creation.

## Creating a CRUD Route

1. Derive a class from `CrudModel` and set route path in contructor

    ```ts
    export default class CrudTodoExample extends CrudModel<TodoItem> {
      constructor() {
       super("/todos");
      }
    }
    ```

2. Define Schemas for requests by overriding base class methods:
    * `createSchema`: Body schema for create requests
    * `listFilterSchema`: Schema for filters
    * `updateSchema`: Schema for path operations
    * `uniqueIdSchema`: Schema for the unique object ID. Default to UUIDv4

3. Implement abstract model operations:
   * `create`: Create a new object
   * `count`: Count the number of objects based on a given filter in key-value format
   * `list`: Retrieve objects based on filter and optional pagination
   * `getById`: Retrieve an object by its unique ID
   * `patchSingle`: Apply a given update to an object
   * `delete`: Delete an object

4. (Optional) Override additional functions / fields to control behavior:
   * `transformReply`: This function is applied to each object before it is returned via API. Use cases are for example removing properties.
   * `getAuthModules`: Defines required authentication modules for the endpoints
   * `rbacConfiguration`: Defined which verbs are associated to CRUD operations

5. Register CRUD model on server:
    
    In `src/server.ts` within `setupRoutes` function:
    ```ts
    const crudModels: CrudModel<unknown>[] = [new CrudTodoExample()];
    ```