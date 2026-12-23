import type {CardRepository} from "./card.repository";
import type {ColumnRepository} from "../columns/column.repository";
import type {WorkspaceRepository} from "../workspaces/workspace.repository";
import type {CreateCardInput, MoveCardInput, UpdateCardInput} from "./card.schema";
import {AppError} from "../../errors/app-error";
import {assertWorkspaceRole} from "../workspaces/workspace-access";
import { broadcastToWorkspace } from '../../lib/realtime';
import type { AiService } from '../ai/ai.service';

const POSITION_STEP = 1000;

export class CardService {
    constructor(
        private readonly cardRepository: CardRepository,
        private readonly columnRepository: ColumnRepository,
        private readonly workspaceRepository: WorkspaceRepository,
        private readonly aiService: AiService,
    ) {}

    async create(columnId: string, userId: string, input: CreateCardInput){
        const column = await this.columnRepository.findById(columnId);
        if(!column) {
            throw new AppError('Column not found', 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, column.workspaceId, userId, ['ADMIN', 'MEMBER']);

        const lastPosition = await this.cardRepository.findLastPosition(columnId);
        const card = await this.cardRepository.create({
            ...input,
            columnId,
            position: lastPosition + POSITION_STEP
        });

        broadcastToWorkspace(column.workspaceId, {
            type: 'board:updated',
            workspaceId: column.workspaceId
        });

        return card;
    }

    async update(cardId: string, userId: string, input: UpdateCardInput) {
        const card = await this.cardRepository.findByIdWithColumn(cardId);
        if (!card) {
            throw new AppError('Card not found', 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, card.column.workspaceId, userId, ['ADMIN', 'MEMBER']);

        const updated = await this.cardRepository.update(cardId, input);
        broadcastToWorkspace(card.column.workspaceId, {
            type: 'board:updated',
            workspaceId: card.column.workspaceId
        });

        return updated;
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

        const moved = await this.cardRepository.move(cardId, input.columnId, input.position);

        broadcastToWorkspace(card.column.workspaceId, {
            type: 'board:updated',
            workspaceId: card.column.workspaceId
        });

        return moved;
    }

    async delete(cardId: string, userId: string) {
        const card = await this.cardRepository.findByIdWithColumn(cardId);
        if (!card) {
            throw new AppError('Card not found', 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, card.column.workspaceId, userId, ['ADMIN', 'MEMBER']);
        await this.cardRepository.delete(cardId);

        broadcastToWorkspace(card.column.workspaceId, {
            type: 'board:updated',
            workspaceId: card.column.workspaceId
        });
    }

    async analyze(cardId: string, userId: string) {
        const card = await this.cardRepository.findByIdWithColumn(cardId);
        if (!card) {
            throw new AppError('Card not found', 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, card.column.workspaceId, userId, [
            'ADMIN',
            'MEMBER',
        ]);

        const suggestion = await this.aiService.analyzeCard({
            title: card.title,
            description: card.description,
        });

        const updated = await this.cardRepository.applyAiSuggestion(cardId, suggestion);

        broadcastToWorkspace(card.column.workspaceId, {
            type: 'board:updated',
            workspaceId: card.column.workspaceId,
        });

        return updated;
    }

}