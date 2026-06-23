import { DatabaseCore } from './core';
import { COLLS } from './config';
import { Message } from '../../types';

export class MessagesService {
    constructor(private core: DatabaseCore) {}

    public getAllSupportTickets(): Message[] { 
        return (this.core.cache.messages || []).filter((m: any) => m.type === 'support_ticket'); 
    }
    
    public getUserMessages(uid: string): Message[] { 
        return (this.core.cache.messages || []).filter((m: any) => m.userId === uid || m.recipientGroup === 'all'); 
    }
    
    public getAllMessagesRaw(): Message[] { 
        return this.core.cache.messages || []; 
    }

    public async sendBroadcastMessage(subject: string, content: string) {
        const msg: Message = {
            id: `msg-${Date.now()}`,
            sender: 'admin',
            recipientGroup: 'all',
            subject,
            content,
            type: 'system_update',
            timestamp: new Date().toISOString(),
            isRead: false,
            userId: 'all' 
        };
        await this.core.write(COLLS.MESSAGES, msg);
    }

    public async sendDirectMessage(toUserId: string, content: string, sender: 'admin' | 'user', senderEmail?: string) {
        const msg: Message = {
            id: `msg-${Date.now()}`,
            sender: sender,
            userId: toUserId,
            userEmail: senderEmail || 'support',
            subject: sender === 'admin' ? 'Support Reply' : 'Support Request',
            content: content,
            type: 'support_ticket', 
            timestamp: new Date().toISOString(),
            isRead: false
        };
        await this.core.write(COLLS.MESSAGES, msg);
    }

    public async markMessageRead(mid: string) { 
        await this.core.update('messages', mid, { isRead: true }); 
    }
}
