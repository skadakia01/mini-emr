"use client"

import { useState } from "react"
import Link from "next/link"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import NewPatientForm from "./NewPatientForm"

type Patient = {
  id: number
  firstName: string
  lastName: string
  email: string
  dateOfBirth: string | null
  phone: string | null
  createdAt: string
  _count: { appointments: number; prescriptions: number }
}

function formatDate(val: string | null) {
  if (!val) return "—"
  return new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric",
  }).format(new Date(val))
}

// Search is server-side: a plain GET form updates ?q= (works without JS, results are shareable URLs).
export default function PatientTable({ patients, q }: { patients: Patient[]; q: string }) {
  const [newOpen, setNewOpen] = useState(false)
  
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <h1 className="text-2xl font-bold text-foreground mr-auto">Patients</h1>
        <form action="/admin/patients" method="get" role="search" className="flex gap-2">
          <Input
            name="q"
            type="search"
            placeholder="Search name, email, phone…"
            defaultValue={q}
            aria-label="Search patients"
            className="w-64"
          />
          <Button type="submit" variant="outline">Search</Button>
          {q && <Link href="/admin/patients"><Button type="button" variant="ghost">Clear</Button></Link>}
        </form>
        <Button onClick={() => setNewOpen(true)}>+ New Patient</Button>
      </div>

      {patients.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          {q ? `No patients match “${q}”.` : "No patients yet."}
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted">
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Date of Birth</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead className="text-center">Appts</TableHead>
                <TableHead className="text-center">Rxs</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((p) => (
                <TableRow key={p.id} className="hover:bg-muted transition-colors">
                  <TableCell className="font-medium">
                    {p.firstName} {p.lastName}
                  </TableCell>
                  <TableCell className="text-foreground/70">{p.email}</TableCell>
                  <TableCell className="text-foreground/70">{formatDate(p.dateOfBirth)}</TableCell>
                  <TableCell className="text-foreground/70">{p.phone ?? "—"}</TableCell>
                  <TableCell className="text-center">{p._count.appointments}</TableCell>
                  <TableCell className="text-center">{p._count.prescriptions}</TableCell>
                  <TableCell className="text-right">
                    <Link href={`/admin/patients/${p.id}`}>
                      <Button variant="outline" size="sm">View</Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={newOpen} onOpenChange={(o) => setNewOpen(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New Patient</DialogTitle>
          </DialogHeader>
          <NewPatientForm onSuccess={() => setNewOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  )
}
