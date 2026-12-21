import type {CardRepository} from "./card.repository";
import type {ColumnRepository} from "../columns/column.repository";
import type {WorkspaceRepository} from "../workspaces/workspace.repository";
import type {CreateCardInput, MoveCardInput, UpdateCardInput} from "./card.schema";
import {AppError} from "../../errors/app-error";
import {assertWorkspaceRole} from "../workspaces/workspace-access";

const POSITION_STEP = 1000;

export class CardService {
    constructor(private readonly cardRepository: CardRepository,
                private readonly columnRepository: ColumnRepository,
                private readonly workspaceRepository: WorkspaceRepository) {}

    async create(columnId: string, userId: string, input: CreateCardInput){
        const column = await this.columnRepository.findById(columnId);
        if(!column) {
            throw new AppError('Column not found', 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, column.workspaceId, userId, ['ADMIN', 'MEMBER']);

        const lastPosition = await this.cardRepository.findLastPosition(columnId);
        return this.cardRepository.create({
            ...input,
            columnId,
            position: lastPosition + POSITION_STEP
        });
    }

    async update(cardId: string, userId: string, input: UpdateCardInput) {
        const card = await this.cardRepository.findByIdWithColumn(cardId);
        if (!card) {
            throw new AppError('Card not found', 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, card.column.workspaceId, userId, ['ADMIN', 'MEMBER']);
        return this.cardRepository.update(cardId, input);
    }

    async move(cardId: string, userId: string, input: MoveCardInput) {
        const card = await this.cardRepository.findByIdWithColumn(cardId);
        if (!card) {
            throw new AppError('Card not found', 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, card.column.workspaceId, userId, ['ADMIN', 'MEMBER']);

        const targetColumn = await this.columnRepository.findById(input.columnId);
        if (!targetColumn) {
            throw new AppError('Target column not found', 404);
        }

        if (targetColumn.workspaceId !== card.column.workspaceId) {
            throw new AppError('Cannot move card to a column in another workspace', 403);
        }

        return this.cardRepository.move(cardId, input.columnId, input.position);
    }

    async delete(cardId: string, userId: string) {
        const card = await this.cardRepository.findByIdWithColumn(cardId);
        if (!card) {
            throw new AppError('Card not found', 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, card.column.workspaceId, userId, ['ADMIN', 'MEMBER']);
        await this.cardRepository.delete(cardId);
    }

}