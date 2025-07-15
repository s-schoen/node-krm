import { StatusCodes } from "./http-status-codes.js";

export class APIError extends Error {
  statusCode: number;

  constructor(statusCode: number, message?: string) {
    super(message);
    this.statusCode = statusCode || StatusCodes.INTERNAL_SERVER_ERROR;
  }
}

export class NotFoundError extends APIError {
  constructor(entityType: string, id: string) {
    super(StatusCodes.NOT_FOUND, `${entityType} with id ${id} not found`);
  }
}
