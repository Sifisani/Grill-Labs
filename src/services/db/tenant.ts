import { DatabaseCore } from './core';
import { COLLS } from './config';
import { Business, Butchery, User } from '../../types';

export class TenantService {
    constructor(private core: DatabaseCore) {}

    public async completeBusinessSetup(bizId: string, data: any) {
        await this.core.update(COLLS.BUSINESSES, bizId, {
            isSetupComplete: true,
            costingMethod: data.costingMethod,
            tradingHours: data.tradingHours
        });
    }

    public async updateBusiness(bizId: string, data: Partial<Business>) {
        await this.core.update(COLLS.BUSINESSES, bizId, data);
    }

    public getAllButcheriesForUser(user: User): Butchery[] { 
        return (this.core.cache.butcheries || []).filter((b: any) => b.ownerId === (user.ownerId || user.id)); 
    }
    
    public getButcheries(ownerId: string): Butchery[] { 
        return (this.core.cache.butcheries || []).filter((b: any) => b.ownerId === ownerId); 
    }
    
    public getBusinesses(uid: string): Business[] { 
        return (this.core.cache.businesses || []).filter((b: any) => b.ownerId === uid); 
    }
}
