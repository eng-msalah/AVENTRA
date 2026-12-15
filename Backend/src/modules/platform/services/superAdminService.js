import { collectAgencyReportData } from './analyticsReportData.js';
import { buildAgencyReport } from './analyticsReportAggregate.js';
import CompanyWorkflows from './companyWorkflows.js';
import SubscriptionListingWorkflows from './subscriptionListingWorkflows.js';
import SubscriptionLifecycleWorkflows from './subscriptionLifecycleWorkflows.js';
import CompanyPasswordWorkflows from './companyPasswordWorkflows.js';
import CompanyDeletionWorkflows from './companyDeletionWorkflows.js';
import SystemWorkflows from './systemWorkflows.js';

export class SuperAdminService {
  static async agencyReport({ base = 'USD', rates = {}, companyId } = {}) {
    const data = await collectAgencyReportData({ companyId });
    return buildAgencyReport({ data, base, rates });
  }

  static listCompanies(...args) {
    return CompanyWorkflows.listCompanies(...args);
  }

  static createCompany(...args) {
    return CompanyWorkflows.createCompany(...args);
  }

  static updateCompany(...args) {
    return CompanyWorkflows.updateCompany(...args);
  }

  static listSubscriptions(...args) {
    return SubscriptionListingWorkflows.listSubscriptions(...args);
  }

  static subscribeCompany(...args) {
    return SubscriptionLifecycleWorkflows.subscribeCompany(...args);
  }

  static renewSubscription(...args) {
    return SubscriptionLifecycleWorkflows.renewSubscription(...args);
  }

  static updateSubscription(...args) {
    return SubscriptionLifecycleWorkflows.updateSubscription(...args);
  }

  static deleteSubscription(...args) {
    return SubscriptionLifecycleWorkflows.deleteSubscription(...args);
  }

  static toSubscriptionRow(...args) {
    return SubscriptionListingWorkflows.toSubscriptionRow(...args);
  }

  static resetCompanyPassword(...args) {
    return CompanyPasswordWorkflows.resetCompanyPassword(...args);
  }

  static deleteCompany(...args) {
    return CompanyDeletionWorkflows.deleteCompany(...args);
  }

  static systemHealth(...args) {
    return SystemWorkflows.systemHealth(...args);
  }
}

export default SuperAdminService;
