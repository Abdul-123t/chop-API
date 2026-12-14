export interface CustomerDto {
  id: string;
  fullName: string;
  displayName: string;
  username: string;
  email: string;
  emailVerified: boolean;
  phone: string;
  preferredArea: string;
  foodPreferences: string[];
  onboardingDone: boolean;
  hasPassword: boolean;
  googleLinked: boolean;
  createdAt: string;
}

export interface CustomerAddressDto {
  id: string;
  label: string;
  area: string;
  street: string;
  building: string;
  landmark: string;
  directions: string;
  isDefault: boolean;
}
