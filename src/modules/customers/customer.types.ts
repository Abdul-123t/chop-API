export interface CustomerDto {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  preferredArea: string;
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
